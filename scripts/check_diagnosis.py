"""Regression checks against the original merged PR titles and problem text."""
import runpy
import sys
import json
from pathlib import Path

root = Path(sys.argv[1])
sys.argv = ["score.py", str(root), ".", ".", "2026-12-21T19:08:18Z"]
classify = runpy.run_path(str(Path(__file__).with_name("score.py")))["classify"]
expected = {106582: 2, 135943: 2, 120491: 2, 130350: 2, 134014: 4, 133279: 4}
for file in root.glob("*.json"):
    for row in json.loads(file.read_text()):
        number = row["number"]
        if number in expected:
            result = classify(row)
            assert result[:2] == (1, expected.pop(number)), (number, result)
assert not expected, expected
print("Verified four diagnosis cases and two failure prevention cases")
