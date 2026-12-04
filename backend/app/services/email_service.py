import requests
import smtplib
import ssl

from email.message import EmailMessage
from email.utils import parseaddr
from urllib.parse import urlencode

from flask import current_app


def send_password_reset_email(recipient, token):
    """Send a secure password recovery link."""

    config = current_app.config

    backend = config.get("EMAIL_BACKEND", "smtp")

    if backend not in {"smtp", "resend", "brevo"}:
        raise RuntimeError("Unsupported email backend.")

    required_settings = {
        "resend": ("RESEND_API_KEY", "EMAIL_FROM", "FRONTEND_URL"),
        "brevo": ("BREVO_API_KEY", "EMAIL_FROM", "FRONTEND_URL"),
        "smtp": ("SMTP_HOST", "SMTP_FROM_EMAIL", "FRONTEND_URL"),
    }[backend]

    if not all(config.get(key) for key in required_settings):
        raise RuntimeError("Email delivery is not configured.")

    # Build the link using the configured frontend URL,
    # rather than an untrusted request Host header.
    query = urlencode({"token": token})

    reset_url = (
        f"{config['FRONTEND_URL']}"
        f"/reset-password?{query}"
    )

    expiry_minutes = int(
        config["PASSWORD_RESET_TOKEN_EXPIRES"]
        .total_seconds() / 60
    )

    message = EmailMessage()

    message["Subject"] = "Reset your BookEase password"
    message["From"] = (
        config["EMAIL_FROM"]
        if backend in {"resend", "brevo"}
        else config["SMTP_FROM_EMAIL"]
    )
    message["To"] = recipient

    message.set_content(
        "Hello,\n\n"
        "We received a request to reset your BookEase password.\n\n"
        "Use the following link to create a new password:\n\n"
        f"{reset_url}\n\n"
        f"This link expires in {expiry_minutes} minutes "
        "and can only be used once.\n\n"
        "If you did not request a password reset, "
        "you can safely ignore this email.\n\n"
        "Regards,\n"
        "The BookEase Team"
    )

    if backend == "brevo":
        sender_name, sender_email = parseaddr(
            config["EMAIL_FROM"]
        )

        if not sender_email or "@" not in sender_email:
            raise RuntimeError("Invalid email sender configuration.")

        try:
            response = requests.post(
                "https://api.brevo.com/v3/smtp/email",
                headers={
                    "api-key": config["BREVO_API_KEY"],
                    "Content-Type": "application/json",
                    "Accept": "application/json",
                },
                json={
                    "sender": {
                        "name": sender_name or "BookEase",
                        "email": sender_email,
                    },
                    "to": [{"email": recipient}],
                    "subject": str(message["Subject"]),
                    "textContent": message.get_content(),
                },
                timeout=(5, 15),
                allow_redirects=False,
            )
        except requests.RequestException:
            raise RuntimeError(
                "Email delivery request failed."
            ) from None

        if not 200 <= response.status_code < 300:
            raise RuntimeError(
                "Email provider rejected the request."
            )

        return

    if backend == "resend":
        try:
            response = requests.post(
                "https://api.resend.com/emails",
                headers={
                    "Authorization": (
                        f"Bearer {config['RESEND_API_KEY']}"
                    ),
                    "Content-Type": "application/json",
                },
                json={
                    "from": str(message["From"]),
                    "to": [recipient],
                    "subject": str(message["Subject"]),
                    "text": message.get_content(),
                },
                timeout=(5, 15),
                allow_redirects=False,
            )
        except requests.RequestException:
            raise RuntimeError(
                "Email delivery request failed."
            ) from None

        if not 200 <= response.status_code < 300:
            raise RuntimeError(
                "Email provider rejected the request."
            )

        return

    if not config["SMTP_USE_TLS"]:
        raise RuntimeError("Secure SMTP transport is required.")

    context = ssl.create_default_context()

    with smtplib.SMTP(
        config["SMTP_HOST"],
        config["SMTP_PORT"],
        timeout=config["SMTP_TIMEOUT"]
    ) as server:

        server.ehlo()
        server.starttls(context=context)
        server.ehlo()

        if config["SMTP_USERNAME"]:
            server.login(
                config["SMTP_USERNAME"],
                config["SMTP_PASSWORD"]
            )

        server.send_message(message)
