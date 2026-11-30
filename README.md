# Gitok

A read-only Git history explorer. Run `gitok` inside a repository or pass a
path (`gitok ~/projects/my-repo`). Gitok opens the default browser and prints
a private loopback URL. Leave the terminal running; press Ctrl+C to stop.
For headless use, `gitok --no-browser` prints the URL without opening it.

- Like plain `gitk`, the initial view starts at `HEAD` and follows its ancestors.
  Choose **All refs** for the broader `gitk --all` view, including tool-created refs.
- Select a commit in the compact history strip to read its full-width patch
  below. With a commit focused, use the up/down arrows to move through history.
  Expand **Commit information & file stats** for the message and summary.
  **Focus diff** hides history and filters (Escape brings them back);
  **Wrap lines** keeps long changes readable without sideways scrolling.
- Search commit messages across history (type a phrase and press Enter), or
  enable **First parent** to follow only the first parent at merges.
- **Compare branches** lists commits reachable from Branch but not Base.
  **Combined diff** compares their merge base to Branch; it does not switch
  branches or include uncommitted changes.
- History loads 100 commits at a time. Patches show up to 1 MiB. Refresh the
  page to pick up updated branches. All assets are local; no account or network
  service is needed.

## Install on Linux

Requires Python 3.9+, Git 2.31+, and a modern browser. From this directory:

```sh
chmod +x gitok
mkdir -p ~/.local/bin
ln -s "$PWD/gitok" ~/.local/bin/gitok
```

Keep the project directory in place and ensure `~/.local/bin` is on `PATH`.
To uninstall, remove the `~/.local/bin/gitok` symlink.

Run the integration tests with `python3 -m unittest -v`.
