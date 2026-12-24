"""Read a local policy and write a machine-readable audit to stdout."""
import argparse
import json

from . import analyse_policy, load_and_validate


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("policy", help="path to an ordered policy CSV")
    parser.add_argument("--strict", action="store_true", help="exit 1 on findings")
    args = parser.parse_args(argv)
    result = load_and_validate(args.policy)
    if not result.ok:
        print(json.dumps({"valid": False, "errors": result.errors}))
        return 2
    findings = analyse_policy(result.policy).findings()
    print(json.dumps({"valid": True, "warnings": result.warnings, "findings": findings}, indent=2))
    return int(args.strict and bool(findings))


if __name__ == "__main__":
    raise SystemExit(main())
