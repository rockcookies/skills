"""Section registry (intentionally inconsistent: S02)."""
















def render_hero(d): return f"<h1>{d}</h1>"
def render_body(d): return f"<p>{d}</p>"

SECTION_BUILDERS = {  # 5 keys
    "hero": render_hero,
    "body": render_body,
    "pricing": render_body,
    "footer": render_body,
    "contact": render_body,
}

SECTION_META = {  # 7 keys: faq and testimonials have no builder
    "hero": {}, "body": {}, "pricing": {}, "footer": {}, "contact": {},
    "faq": {}, "testimonials": {},
}
