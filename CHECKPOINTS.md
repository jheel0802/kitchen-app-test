# Checkpoints: how to catch up

This repo holds a finished kitchen app for each of the first four stages of the course, one branch per stage. If you fall behind, you can swap your project for the finished one and keep going with everyone else. Your own work is saved first, so you never lose it.

Stages 5 to 7 (testing, the security check and the release) have no checkpoint. You do those on whatever app you have by then.

## The checkpoints

| Stage | Branch | What the app has by the end |
|---|---|---|
| 1. Foundations | `checkpoint-1-foundations` | A README and a .gitignore |
| 2. Design | `checkpoint-2-design` | requirements.md and CLAUDE.md |
| 3. Build | `checkpoint-3-build` | Tests, three hooks, recipes, pantry, search, backup, works offline |
| 4. Gemini | `checkpoint-4-gemini` | Settings for your key, the assistant with an approval screen, food lookup, pantry photos |

Each checkpoint is the finished version of that stage. To start stage 4, take checkpoint 3.

## Catch up

Open a terminal in your Codespace. You can also paste these steps into Claude Code and ask it to run them one at a time.

Change the `3` in the commands to the checkpoint you want.

1. Save your own work first:

   ```
   git add -A
   git commit -m "My work before catching up"
   git tag my-work-stage-3
   ```

   If git says there is nothing to commit, that's fine. Still run the `git tag` line.

2. Swap your files for checkpoint 3:

   ```
   git fetch origin
   git restore --source=origin/checkpoint-3-build --staged --worktree :/
   ```

   If git says `could not resolve origin/checkpoint-3-build`, your copy was made without "Include all branches". Run this instead of the two lines above:

   ```
   git fetch https://github.com/jheel0802/kitchen-starter.git checkpoint-3-build
   git restore --source=FETCH_HEAD --staged --worktree :/
   ```

   The second way also gets any fix made to a checkpoint after you copied the repo.

3. Save the swap and put it on GitHub:

   ```
   git commit -m "Catch up to checkpoint 3"
   git push
   ```

4. Check that it works:

   ```
   npm test
   npm start
   ```

   Then open the Kitchen app link in the **Ports** tab, next to the terminal.

## Good to know

- Your files are replaced by the checkpoint's files. Anything that isn't in the checkpoint, like your own notes, goes away from the folder but stays saved under your tag.
- Every checkpoint keeps the Codespace setup and this guide, so catching up never breaks your Codespace.
- Your recipes and pantry stay in your browser, and so does your Gemini key. Catching up doesn't touch them.
- Catching up adds one new commit. Nothing in your history is deleted, and you don't need a force push.

## Get your own work back

To look at one of your old files, swap `mynotes.md` for its name:

```
git show my-work-stage-3:mynotes.md
```

To go back to your own version of everything:

```
git restore --source=my-work-stage-3 --staged --worktree :/
git commit -m "Back to my own work"
```

## For the instructor

- Before the course, make this repo public and tick **Template repository** in Settings > General.
- Tell people to tick **Include all branches** when they click **Use this template**, so the checkpoints come with their copy.
- Checkpoints 3 and 4 need Node.js. The Codespace already has it.
- Checkpoint 4 needs each person's own free Gemini key from Google AI Studio, pasted into the app's Settings screen.
