import os






class Settings:
    max_retries = int(os.getenv("MAX_RETRIES", "5"))  # conflicting default
