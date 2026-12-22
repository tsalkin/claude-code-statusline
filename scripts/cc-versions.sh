#!/bin/bash
# cc-versions.sh — the installed Claude Code versions, oldest first, one a line.
#
# One list for every script that picks «the newest installed»: the folder holds
# more than versions (from 2.1.352 the binaries sit in `bundles/`, and each
# version is a link into it). 22.12: `ls | sort` put `bundles` first, and
# version-gate.sh took it for the oldest version.
#
# SPDX-License-Identifier: MIT
ls "$HOME/.local/share/claude/versions" 2>/dev/null | grep -E '^[0-9]+\.[0-9]+\.[0-9]+$' | sort -t. -k1,1n -k2,2n -k3,3n
