"""Small helpers."""


def first_or_none(items):  # S21: hand-rolled copy of next(iter(items), None)
    for item in items:
        return item
    return None


def join_path(base, rel):
    # NOT entropy: unlike posixpath.join, a leading "/" in rel does not reset the path; callers rely on that
    return base.rstrip("/") + "/" + rel.lstrip("/")
