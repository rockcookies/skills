#!/usr/bin/env python3
"""Deterministic editors for `git rebase -i`, so no editor ever opens.

    todo <instruction>   used as GIT_SEQUENCE_EDITOR (git appends the todo path)
    msg  <message-file>  used as GIT_EDITOR          (git appends the file to write)

Standard library only. On anything it cannot do safely it exits non-zero and
leaves the file untouched, so git aborts the rebase instead of rewriting
history from a half-understood instruction.
"""
from __future__ import annotations

import sys
from pathlib import Path

PICK = {"pick", "p"}
OTHER_ACTIONS = {"squash", "s", "fixup", "f", "drop", "d", "reword", "r", "edit", "e",
                 "exec", "x", "break", "b", "label", "l", "reset", "t", "merge", "m",
                 "update-ref", "u"}

USAGE = """usage:
  rebase-editor.py todo <squash-rest|fixup-rest|drop=SHA|reword=SHA> <todo-path>
  rebase-editor.py msg  <message-file> <path-to-write>"""


def die(message: str) -> None:
    print(f"rebase-editor: {message}", file=sys.stderr)
    raise SystemExit(1)


def parse_args(argv: list[str]) -> tuple[str, str, Path]:
    if len(argv) != 3:
        print(USAGE, file=sys.stderr)
        raise SystemExit(2)
    subcommand, argument, target = argv
    if subcommand not in {"todo", "msg"}:
        print(USAGE, file=sys.stderr)
        raise SystemExit(2)
    return subcommand, argument, Path(target)


def split_line(line: str) -> tuple[str, str, str]:
    """Return (action, sha, rest) for an action line; action is "" otherwise."""
    stripped = line.strip()
    if not stripped or stripped.startswith("#"):
        return "", "", line
    head, _, tail = stripped.partition(" ")
    if head in PICK or head in OTHER_ACTIONS:
        sha, _, subject = tail.partition(" ")
        return head, sha, subject
    return "", "", line


def rewrite_todo(instruction: str, path: Path) -> None:
    if instruction in {"squash-rest", "fixup-rest"}:
        target_action = "squash" if instruction == "squash-rest" else "fixup"
        by_prefix = None
    elif "=" in instruction:
        name, _, prefix = instruction.partition("=")
        if name not in {"drop", "reword"} or not prefix:
            die(f"unknown instruction: {instruction}")
        target_action = name
        by_prefix = prefix
    else:
        die(f"unknown instruction: {instruction}")

    try:
        lines = path.read_text(encoding="utf-8").splitlines()
    except OSError as error:
        die(f"cannot read {path}: {error}")
    except UnicodeDecodeError:
        die(f"{path} is not UTF-8 text")

    out: list[str] = []
    picks = 0
    rewritten = 0
    seen_first_pick = False
    for line in lines:
        action, sha, subject = split_line(line)
        if action not in PICK:
            out.append(line)
            continue
        picks += 1
        new_action = action
        if by_prefix is None:
            if seen_first_pick:
                new_action = target_action
                rewritten += 1
            seen_first_pick = True
        elif sha.startswith(by_prefix):
            new_action = target_action
            rewritten += 1
        out.append(f"{new_action} {sha} {subject}".rstrip())

    if picks == 0:
        die("no pick lines in the todo list; nothing to rewrite")
    if rewritten == 0:
        die(f"instruction {instruction} matched no pick line; todo left untouched")
    if by_prefix is None and picks < 2:
        die(f"{instruction} needs at least two picks, found {picks}")
    if not any(split_line(line)[0] in PICK for line in out):
        die("result would drop every commit; todo left untouched")

    print(f"rebase-editor: instruction={instruction}", file=sys.stderr)
    print("rebase-editor: resulting todo list:", file=sys.stderr)
    for line in out:
        if not line.startswith("#"):
            print(f"  {line}", file=sys.stderr)
    path.write_text("\n".join(out) + "\n", encoding="utf-8")


def write_message(source: Path, target: Path) -> None:
    try:
        message = source.read_text(encoding="utf-8")
    except OSError as error:
        die(f"cannot read message file {source}: {error}")
    except UnicodeDecodeError:
        die(f"{source} is not UTF-8 text")
    if not message.strip():
        die(f"message file {source} is empty; refusing to write an empty commit message")
    target.write_text(message if message.endswith("\n") else message + "\n", encoding="utf-8")


def main(argv: list[str]) -> None:
    subcommand, argument, target = parse_args(argv)
    if subcommand == "todo":
        rewrite_todo(argument, target)
    else:
        write_message(Path(argument), target)


if __name__ == "__main__":
    main(sys.argv[1:])
