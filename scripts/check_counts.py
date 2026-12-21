"""Independent top-five frequency check using integer arithmetic."""

import itertools, json
from pathlib import Path

data = json.loads(Path("public/data.json").read_text())
people = sorted(data["people"], key=lambda p: p["name"].lower())


def credit(item, model):
    signal = item["signal"]
    if model == 1:
        if item.get("reach") == "Opt-in":
            return 13
        if signal in ("Self-hosted benchmark", "Reported comparison", "Matching patch"):
            return 20
        if signal in ("Closing issue", "Reported check"):
            return 17
        return 13
    if model == 4:
        if item.get("reach") == "Opt-in":
            return 12
        if signal == "Matching patch":
            return 20
        return 10 if item["level"] == 1 else 16
    return 20


for m in range(5):
    for j, size in enumerate([3, 5, 7]):
        points = [
            [
                sum(
                    credit(e, m) * e["level"] * weight
                    for e, weight in zip(items[:size], [30, 25, 20, 15, 10, 7, 5])
                )
                ** (4 if m == 3 else 1)
                for items in p["picks"]
            ]
            for p in people
        ]
        counts = [0] * len(people)
        for a, b, c in itertools.product(range(4, 27), repeat=3):
            f = 40 - a - b - c
            if not 4 <= f <= 26:
                continue
            if m == 2:
                f = 0
            values = [a * x + b * y + c * z + f * q for x, y, z, q in points]
            for i in sorted(range(len(people)), key=values.__getitem__, reverse=True)[
                :5
            ]:
                counts[i] += 1
        assert sum(counts) == 14545
        assert counts == [p["studies"][m]["sizes"][j] for p in people], (m, size)
    print("Matched model", m)
