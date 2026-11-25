"""
Development settings for Pocomat HRMS.
"""

import os

from .base import *  # noqa: F401, F403

DEBUG = True

ALLOWED_HOSTS = ["*"]

COMPANY_EMAIL_DOMAIN = os.getenv("COMPANY_EMAIL_DOMAIN", "pocomat.com").strip()

# Inherit MAILERS from base.py, which defaults EMAIL_BACKEND to console.EmailBackend
# so nothing is ever emailed by accident during local development.
