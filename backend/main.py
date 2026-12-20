import os
import smtplib
import ssl
from datetime import datetime, timezone
from email.message import EmailMessage
from typing import Any

from dotenv import load_dotenv
from fastapi import BackgroundTasks, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pymongo import MongoClient

load_dotenv()

client = MongoClient(os.environ["MONGO_URI"])
db = client[os.getenv("MONGO_DB", "jodbaaki")]
invoices = db["invoices"]
settings = db["settings"]  # holds "catalog" and "company" docs

app = FastAPI(title="JodBaaki API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("CORS_ORIGINS", "http://localhost:5173").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------- helpers ----------
def clean(doc: dict) -> dict:
    doc = dict(doc)
    doc.pop("_id", None)
    return doc


def send_bill_email(invoice: dict) -> None:
    """Runs in background. Marks the invoice as emailed on success."""
    try:
        customer = (invoice.get("customer") or {}).get("name") or "—"
        company = (invoice.get("company") or {}).get("companyName") or "JodBaaki"
        items = invoice.get("items") or []
        total = invoice.get("grandTotal", 0)

        lines = "\n".join(
            f"  {i+1}. {it.get('name','')} ({it.get('size','')}) "
            f"x {it.get('quantity',0)} @ Rs.{it.get('price',0)}"
            for i, it in enumerate(items)
            if it.get("name")
        )

        msg = EmailMessage()
        msg["Subject"] = f"New Bill #{invoice.get('invoiceNumber')} – {customer} – Rs.{total}"
        msg["From"] = os.environ["SMTP_USER"]
        msg["To"] = os.environ["NOTIFY_TO"]
        msg.set_content(
            f"A new bill was generated.\n\n"
            f"Company : {company}\n"
            f"Bill No : {invoice.get('invoiceNumber')}\n"
            f"Date    : {invoice.get('issueDate')}\n"
            f"Customer: {customer}\n"
            f"Mobile  : {(invoice.get('customer') or {}).get('contactNo','')}\n"
            f"Payment : {invoice.get('paymentMode')}\n\n"
            f"Items:\n{lines}\n\n"
            f"Grand Total: Rs.{total}\n"
        )

        ctx = ssl.create_default_context()
        with smtplib.SMTP_SSL(
            os.getenv("SMTP_HOST", "smtp.gmail.com"),
            int(os.getenv("SMTP_PORT", 465)),
            context=ctx,
        ) as s:
            s.login(os.environ["SMTP_USER"], os.environ["SMTP_PASSWORD"])
            s.send_message(msg)

        invoices.update_one(
            {"_id": invoice["id"]},
            {"$set": {"emailSentAt": datetime.now(timezone.utc).isoformat()}},
        )
    except Exception as e:  # don't crash the request
        print("Email failed:", e)


# ---------- invoices ----------
@app.get("/api/invoices")
def list_invoices():
    return [clean(d) for d in invoices.find().sort("updatedAt", -1)]


@app.put("/api/invoices/{invoice_id}")
def upsert_invoice(
    invoice_id: str,
    body: dict[str, Any],
    background: BackgroundTasks,
    notify: bool = False,
):
    if body.get("id") != invoice_id:
        raise HTTPException(400, "id mismatch")

    existing = invoices.find_one({"_id": invoice_id}, {"emailSentAt": 1})
    body = clean(body)
    if existing and existing.get("emailSentAt"):
        body["emailSentAt"] = existing["emailSentAt"]  # preserve

    invoices.replace_one({"_id": invoice_id}, {"_id": invoice_id, **body}, upsert=True)

    # Email only once per bill, only when asked (Generate Bill)
    email_queued = notify and not (existing and existing.get("emailSentAt"))
    if email_queued:
        background.add_task(send_bill_email, body)

    return {"ok": True, "emailQueued": bool(email_queued)}


@app.delete("/api/invoices/{invoice_id}")
def delete_invoice(invoice_id: str):
    invoices.delete_one({"_id": invoice_id})
    return {"ok": True}


# ---------- catalog ----------
@app.get("/api/catalog")
def get_catalog():
    doc = settings.find_one({"_id": "catalog"})
    return doc["products"] if doc else []


@app.put("/api/catalog")
def save_catalog(body: dict[str, Any]):
    settings.replace_one(
        {"_id": "catalog"}, {"_id": "catalog", "products": body["products"]}, upsert=True
    )
    return {"ok": True}


# ---------- company profile ----------
@app.get("/api/company")
def get_company():
    doc = settings.find_one({"_id": "company"})
    return clean(doc) if doc else {}


@app.put("/api/company")
def save_company(body: dict[str, Any]):
    settings.replace_one({"_id": "company"}, {"_id": "company", **body}, upsert=True)
    return {"ok": True}