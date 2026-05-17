import inspect
import json
from pathlib import Path

from datasets import Dataset
from ragas import evaluate
try:
    from ragas.metrics.base import Metric
except Exception:
    Metric = None

try:
    from ragas.metrics.collections import (
        answer_relevancy,
        context_precision,
        faithfulness,
    )
except ImportError:
    from ragas.metrics import answer_relevancy, context_precision, faithfulness

DATA_PATH = Path(__file__).with_name("data.json")


def load_data():
    if not DATA_PATH.exists():
        raise FileNotFoundError("data.json not found in ra_eval.")

    raw = DATA_PATH.read_text(encoding="utf-8").strip()
    if not raw:
        raise ValueError("data.json is empty. Download /export and save it here.")

    data = json.loads(raw)
    if not isinstance(data, list):
        raise ValueError("data.json must be a JSON array.")

    cleaned = []
    for item in data:
        if not isinstance(item, dict):
            continue

        question = str(item.get("question", "")).strip()
        answer = str(item.get("answer", "")).strip()
        contexts = item.get("contexts", [])

        if isinstance(contexts, str):
            contexts = [contexts]
        contexts = [str(c).strip() for c in contexts if str(c).strip()]

        if not question or not answer or not contexts:
            continue

        ground_truth = item.get("ground_truth")
        if ground_truth is None:
            ground_truth = answer
        elif not isinstance(ground_truth, str):
            ground_truth = str(ground_truth)

        cleaned.append(
            {
                "question": question,
                "answer": answer,
                "contexts": contexts,
                "ground_truth": ground_truth,
            }
        )

    if not cleaned:
        raise ValueError(
            "No valid entries found in data.json. Export data from /export and save it here."
        )

    return cleaned


def main():
    data = load_data()
    dataset = Dataset.from_list(data)

    def is_metric(obj):
        if Metric is not None and isinstance(obj, Metric):
            return True
        return hasattr(obj, "name") and hasattr(obj, "score")

    def init_metric(metric):
        if is_metric(metric):
            return metric
        if inspect.isclass(metric):
            instance = metric()
            if is_metric(instance):
                return instance
        if callable(metric):
            instance = metric()
            if is_metric(instance):
                return instance
        raise TypeError(f"Metric {metric} is not initializable.")

    metrics = [
        init_metric(faithfulness),
        init_metric(answer_relevancy),
        init_metric(context_precision),
    ]
    results = evaluate(dataset, metrics=metrics)

    print("\nRAGAS RESULTS (avg):")
    try:
        scores = results.to_pandas().mean(numeric_only=True).to_dict()
        for key in ["faithfulness", "answer_relevancy", "context_precision"]:
            if key in scores:
                print(f"{key}: {scores[key]:.4f}")
    except Exception:
        print(results)


if __name__ == "__main__":
    main()