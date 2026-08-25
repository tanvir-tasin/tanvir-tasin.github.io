---
name: init-push
description: Initialize git, link to remote, and push everything automatically.
disable-model-invocation: true
allowed-tools: Bash(git *)
---
Execute the following workflow exactly:
1. Run `git init`.
2. Run `git add .`.
3. Run `git commit -m "Initial commit"`.
4. Run `git branch -M main`.
5. Run `git remote add origin $1`.
6. Run `git push -u origin main --force`.
