
import os
from datetime import timedelta
from pathlib import Path
from dotenv import load_dotenv


# Load environment variables from the backend directory
BASE_DIR = Path(__file__).resolve().parent

load_dotenv(BASE_DIR / ".env")


def get_required_env(name):
    """Retrieve a required environment variable."""
    value = os.getenv(name)

    if not value or not value.strip():
        raise RuntimeError(
            f"Missing required environment variable: {name}"
        )

    return value


def normalize_database_url(url):
    """Use the installed psycopg 3 PostgreSQL driver."""

    url = url.strip()

    if url.startswith("postgres://"):
        return url.replace(
            "postgres://", "postgresql+psycopg://", 1
        )

    if url.startswith("postgresql://"):
        return url.replace(
            "postgresql://", "postgresql+psycopg://", 1
        )

    return url


class Config:

    # Application environment
    APP_ENV = os.getenv(
        "APP_ENV", "development"
    ).strip().lower()

    DEBUG = False

    # Explicit frontend origins
    CORS_ORIGINS = [
        origin.strip().rstrip("/")
        for origin in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,"
            "http://localhost:5174,"
            "http://127.0.0.1:5173,"
            "http://127.0.0.1:5174"
        ).split(",")
        if origin.strip()
    ]

    # Image storage backend
    STORAGE_BACKEND = os.getenv(
        "STORAGE_BACKEND", "local"
    ).strip().lower()

    SUPABASE_URL = os.getenv(
        "SUPABASE_URL", ""
    ).strip().rstrip("/")

    SUPABASE_SECRET_KEY = os.getenv(
        "SUPABASE_SECRET_KEY", ""
    ).strip()

    SUPABASE_SERVICE_ROLE_KEY = os.getenv(
        "SUPABASE_SERVICE_ROLE_KEY", ""
    ).strip()

    SUPABASE_STORAGE_BUCKET = os.getenv(
        "SUPABASE_STORAGE_BUCKET", "bookease-images"
    ).strip()

    # Persistent storage root
    UPLOAD_ROOT = Path(
        os.getenv("UPLOAD_ROOT", "").strip()
        or str(BASE_DIR / "instance" / "uploads")
    )

    # Flask security
    SECRET_KEY = get_required_env("SECRET_KEY")

    # Database connection
    SQLALCHEMY_DATABASE_URI = normalize_database_url(
        os.getenv(
            "DATABASE_URL",
            "sqlite:///bookease.db"
        )
    )

    SQLALCHEMY_ENGINE_OPTIONS = {
        "pool_pre_ping": True
    }

    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # JWT authentication
    JWT_SECRET_KEY = get_required_env("JWT_SECRET_KEY")

    JWT_ACCESS_TOKEN_EXPIRES = timedelta(hours=1)

    # Google Identity Services
    GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "").strip()


    # Password recovery
    PASSWORD_RESET_TOKEN_EXPIRES = timedelta(minutes=30)

    FRONTEND_URL = os.getenv(
        "FRONTEND_URL",
        "http://localhost:5173"
    ).rstrip("/")

    # Transactional email provider
    EMAIL_BACKEND = os.getenv(
        "EMAIL_BACKEND", "smtp"
    ).strip().lower()

    RESEND_API_KEY = os.getenv(
        "RESEND_API_KEY", ""
    ).strip()

    BREVO_API_KEY = os.getenv(
        "BREVO_API_KEY", ""
    ).strip()

    EMAIL_FROM = os.getenv(
        "EMAIL_FROM", ""
    ).strip()

    # Email delivery
    SMTP_HOST = os.getenv("SMTP_HOST", "")
    SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
    SMTP_USERNAME = os.getenv("SMTP_USERNAME", "")
    SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
    SMTP_FROM_EMAIL = os.getenv("SMTP_FROM_EMAIL", "")

    SMTP_USE_TLS = (
        os.getenv("SMTP_USE_TLS", "true").lower() == "true"
    )

    SMTP_TIMEOUT = 10

    # Profile picture storage
    AVATAR_UPLOAD_FOLDER = UPLOAD_ROOT / "avatars"

    # Maximum uploaded image size: 5 MB
    AVATAR_MAX_FILE_SIZE = 5 * 1024 * 1024

    # Maximum decoded image dimensions
    AVATAR_MAX_PIXELS = 20_000_000

    # Supported image formats
    AVATAR_ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}

    # Processed avatar dimensions
    AVATAR_IMAGE_SIZE = (512, 512)

    # Processed image quality
    AVATAR_IMAGE_QUALITY = 85

    # Public business branding storage
    BRANDING_UPLOAD_FOLDER = UPLOAD_ROOT / "branding"

    BRANDING_LOGO_MAX_SIZE = 5 * 1024 * 1024
    BRANDING_COVER_MAX_SIZE = 10 * 1024 * 1024
    BRANDING_MAX_PIXELS = 20_000_000

    BRANDING_ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}

    BRANDING_LOGO_DIMENSIONS = (512, 512)
    BRANDING_COVER_DIMENSIONS = (1600, 900)

    # Individual service photographs
    BRANDING_SERVICE_MAX_SIZE = 5 * 1024 * 1024
    BRANDING_SERVICE_DIMENSIONS = (1200, 900)

    BRANDING_IMAGE_QUALITY = 85


    # Authentication rate limiting
    RATELIMIT_STORAGE_URI = os.getenv(
        "RATELIMIT_STORAGE_URI",
        "memory://"
    )

    RATELIMIT_HEADERS_ENABLED = True
