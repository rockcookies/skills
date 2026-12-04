API_KEY = "sk-demo-hardcoded"  # security smell, NOT entropy (B01 only with --lens=bugs)











class JobStore:
    def persist(self): ...  # declared, never called
    def restore(self): ...






def upload(blob): ...  # never called
