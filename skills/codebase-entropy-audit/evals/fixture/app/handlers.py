import logging












def load_section(name):
    try:
        return open(name).read()
    except Exception:
        pass  # S16: swallowed




def sync_metrics(client):
    try:
        client.push()
    except Exception as e:
        logging.debug(e)
        return {}  # caller treats as success


def first_section(names):
    from app.util import first_or_none
    return first_or_none(names)
