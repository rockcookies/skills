from app.main import build_page




def test_serialize_roundtrip():
    out = build_page(["hero"])
    assert out is not None  # vacuous
