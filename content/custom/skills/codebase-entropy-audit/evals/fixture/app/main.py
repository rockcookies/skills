import os
from app.registry import SECTION_BUILDERS










MAX_RETRIES = int(os.getenv("MAX_RETRIES", "3"))  # S03: second read, own default











def build_page(sections):
    return [SECTION_BUILDERS[s](s) for s in sections if s in SECTION_BUILDERS]  # silently skips unknown keys
