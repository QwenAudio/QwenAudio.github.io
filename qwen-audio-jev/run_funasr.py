"""Run one downloaded full-clip showcase request with the FunASR SDK."""

import argparse
import json
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", required=True, type=Path, help="Downloaded request JSON beside its WAV files")
    parser.add_argument("--checkpoint", required=True, type=Path, help="Complete local Jev or Tiny export")
    parser.add_argument("--device", choices=("cpu", "cuda:0"), default="cuda:0",
                        help="Use cpu for native Jev-Tiny inference, or cuda:0 for one visible GPU (default)")
    parser.add_argument("--work-dir", type=Path, help="Optional private directory to retain worker inputs and logs")
    args = parser.parse_args()
    path = args.input.expanduser().resolve()
    checkpoint = args.checkpoint.expanduser().resolve()
    if not checkpoint.is_dir():
        parser.error("Pass a complete local checkpoint directory, not a Hub identifier")
    try:
        request = json.loads(path.read_text(encoding="utf-8"))
        names = request["audio"]
        if not isinstance(names, list) or not 1 <= len(names) <= 2:
            raise ValueError("Expected one or two WAV filenames")
        for name in names:
            if not isinstance(name, str) or not name or Path(name).name != name:
                raise ValueError("Use the unmodified showcase JSON with local WAV filenames")
            if not (path.parent / name).is_file():
                raise ValueError(f"Place {name} beside {path.name}")
    except (KeyError, TypeError, OSError, ValueError) as exc:
        parser.error(str(exc))

    from funasr import AutoModel

    model = AutoModel(model="Qwen-Audio-Jev", jev_checkpoint=str(checkpoint),
                      jev_work_dir=str(args.work_dir.resolve()) if args.work_dir else None,
                      device=args.device, disable_update=True, disable_pbar=True)
    row, = model.generate(input=request, key=path.stem, jev_base_dir=str(path.parent))
    print(json.dumps(row, ensure_ascii=False, allow_nan=False))


if __name__ == "__main__":
    main()
