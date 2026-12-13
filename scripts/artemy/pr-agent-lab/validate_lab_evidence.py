"""Fail-closed evidence schema for the isolated synthetic model lab."""
import json
import pathlib
import re
import sys
from local_model_probe import FIXTURES, digest, grade_case, MODEL

def verify(record):
    if type(record) is not dict or record.get("schema_version") != 1:
        raise ValueError("invalid schema")
    if record.get("status") != "EVALUATION_ONLY" or record.get("provider") != "local ollama (no remote model API)":
        raise ValueError("not a local advisory evaluation")
    if record.get("model") != MODEL or not re.fullmatch(r"(sha256:)?[0-9a-f]{64}",str(record.get("model_digest",""))):
        raise ValueError("unverified model identity")
    cases=record.get("cases")
    if not isinstance(cases,list) or len(cases)!=len(FIXTURES):
        raise ValueError("partial evaluation")
    if {c.get("case") for c in cases}!=set(FIXTURES):
        raise ValueError("missing or duplicate fixture")
    for item in cases:
        name=item["case"]
        fixture=FIXTURES[name]
        if item.get("expected_severity")!=fixture["severity"]:
            raise ValueError("invented fixture severity")
        if item.get("patch_sha256")!=digest(fixture["patch"]):
            raise ValueError("stale or altered patch")
        response=item.get("response")
        if not isinstance(response,str) or not response.strip() or len(response)>3500:
            raise ValueError("empty or oversized inference response")
        if item.get("finding_signal")!=grade_case(name,response):
            raise ValueError("fabricated evaluation signal")
        if not re.fullmatch(r"[0-9a-f]{64}",str(item.get("prompt_sha256",""))):
            raise ValueError("no prompt provenance")
    return {"status":"VALID_SYNTHETIC_EVALUATION_ONLY",
            "model_digest":record["model_digest"],
            "case_signals":{x["case"]:x["finding_signal"] for x in cases}}

if __name__=="__main__":
    print(json.dumps(verify(json.loads(pathlib.Path(sys.argv[1]).read_text())),sort_keys=True))
