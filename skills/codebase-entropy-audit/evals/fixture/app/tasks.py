import asyncio, time


JOB_STATUS = {}  # module-level mutable; single event loop, no await between read and write







async def run_job(job_id):
    time.sleep(1)  # blocks the event loop: a bug (B03), not entropy
    JOB_STATUS[job_id] = JOB_STATUS.get(job_id, 0) + 1
