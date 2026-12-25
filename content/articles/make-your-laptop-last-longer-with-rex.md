Title: Make your laptop last longer with Rex
Date: 2026-12-24
Modified: 2026-12-24
Category: Engineering
Tags: engineering, ai, developer-experience, workflow, agents, rex, terminal, dotfiles
Slug: make-your-laptop-last-longer-with-rex
Authors: Ashwini Chaudhary
Summary: I moved from cmux to Rex, and about half of my coding agents to a Linux server, where I can open the same tabs from my laptop, phone or iPad. Here is why, how it's set up, how I keep both machines the same, and what broke in the first three days.

When I wrote about [Claude Code features](/claude-code-features-you-may-not-have-tried.html) in November, I was running my CLI sessions in [cmux](https://cmux.com/) on my MacBook. I've since moved from cmux to [Rex](https://www.superlogical.com/rex), and about half of my agents don't run on the laptop anymore. They run on a Linux server, and I can open the same tabs from my laptop, my phone or my iPad.

As I write this the server has 18 tabs open, with 14 Claude Code processes and 3 Codex ones. The laptop still has 13 tabs and 14 Claude Code processes of its own. I've been on Rex for about three and a half weeks and the server is only three days old, so these are my early impressions. I've been super happy with the whole thing so far.

We've also built a few things around Rex that I now use all day, and this post covers those too:

- [rex-agents](https://github.com/DiversioTeam/rex-agents), a command line tool that lets agents find, message and start each other.
- [rextop](https://github.com/DiversioTeam/rextop), which shows what the agents left running on every machine and helps clean it up.
- [My dotfiles](https://github.com/ashwch/dotfiles), with the private parts encrypted, which keep every machine I work from the same.

## What this was doing to my laptop

Before this I was regularly freeing up memory, clearing disk space, or waiting to open an app because the CPU was busy, either with the clankers doing a lot of things at once or with a local model being trained. Running agents is only a part of my job, and it was getting in the way of the rest.

Some of that is the amount of work I give them, but the tools have also had some bad bugs this year:

- One Codex user found [about 37 TB written to their SSD in 21 days](https://github.com/openai/codex/issues/28224), mostly by its log database. OpenAI has since cut most of that logging.
- An Antigravity CLI user measured [287 GB written in about three and a half hours](https://github.com/google-antigravity/antigravity-cli/issues/1641), because it kept rewriting a 25 MB log file. That one has been fixed.
- A Claude Code user reported [four idle sessions growing to about 60 GB of memory](https://github.com/anthropics/claude-code/issues/18859) between them and crashing their Mac. That report is from January and is still open.

My MacBook Pro has had 121 TB written to its SSD so far, and the drive's own estimate is that 5% of its life is used, so the SSD should be fine for a long time. The battery is down to 83% of its original capacity after 599 charge cycles. I can't say how much of either came from agents, and I don't know how much longer the laptop will last because of this. But a server can take that load instead, and if a part in it wears out it isn't my laptop that needs replacing.

Most of the heavy work happens over there now. My MacBook isn't being hammered all the time, and it's much easier to use.

<figure><a href="{static}/images/articles/make-your-laptop-last-longer-with-rex/server-btop.webp"><img src="{static}/images/articles/make-your-laptop-last-longer-with-rex/server-btop.webp" alt="The Rex app on my MacBook showing btop on the server. The CPU graph is close to full for most of its width, all 16 threads are between 44% and 96% busy, 40.5 of 62.5 GiB of memory is in use, and the process list is mostly Chrome, Python, Node and Claude. The sidebar lists the sessions on the laptop and the server, with their names blurred." loading="lazy" style="width:100%;height:auto;display:block;"></a><figcaption>btop on the server on its second day, open in Rex on the MacBook. The sidebar has the sessions from both machines. I've blurred the names. Click to see it in full size.</figcaption></figure>

## From cmux to Rex

I was a cmux user and fan for a long time, and we built a lot around it. I had hooks that told me when Claude Code, Codex or Pi was stuck and needed me, and we wrote [pi-cmux](https://github.com/DiversioTeam/pi-cmux) so our Pi extensions could open splits and send notifications too. I [wrote about some of that](/claude-code-features-you-may-not-have-tried.html#i-rarely-babysit-anymore) in November.

It's now easy to start a lot of agents and let them work for hours on their own, and that doesn't fit well on a laptop. One Claude Code session on a feature can mean a worktree, a database, a backend, a frontend, a test run and often a browser too. With ten of those the laptop is busy with everyone's work except mine, the disk is nearly full, and if I close the lid or lose the network they stop getting anything done. I'd like them to keep going in the background while I get on with the rest of my work.

So I needed a way to leave them running somewhere else and manage them from wherever I am, and I wanted the terminal itself to support that instead of me building it around one. Rex came out at the right time for me.

Rex is a terminal app plus a multiplexer from the team behind Ghostty, and the two are separate programs. The Rex server owns the shells, whatever runs in them and their scrollback, and the app connects to it and shows them. Put the server on another machine and the agents, builds and databases run there too.

You can get a good part of this with tmux over SSH, and my dotfiles still have a tmux config. What I get from Rex on top is the same tabs in an app on all three devices, a command line that can point at any of my machines, and tabs that know whether an agent is working or waiting for me.

<figure><a href="{static}/images/articles/make-your-laptop-last-longer-with-rex/where-things-run.svg"><img src="{static}/images/articles/make-your-laptop-last-longer-with-rex/where-things-run.svg" alt="A laptop, an iPhone and an iPad each run the Rex app and connect over a private network to a Linux server. The server runs Rex, the coding agents, and everything they start: worktrees, databases, dev servers, builds, tests and a browser. The laptop also keeps its own Rex server and my signed-in browser." loading="lazy" style="width:100%;height:auto;display:block;"></a><figcaption>What runs on which machine.</figcaption></figure>

## The server

It's a rented dedicated machine with 8 cores, 64 GB of memory and about 900 GB of disk. On paper the M4 Pro in my laptop is the faster chip, but agents spend a lot of their time waiting on a model, and I'd rather have a slower test run over there than a slow laptop here.

Rex installs on it from the laptop:

```bash
rex server install --label devbox ssh://me@devbox -- --tailscale
rex -S devbox new work
```

The first command installs Rex there, adds the machine to my list of hosts as `devbox`, and makes Rex start at boot and keep running after you log out, which Linux doesn't do by default. The second one opens a session on it. After that I installed the agent CLIs on the server, signed in to each one and cloned our repositories, the same as on any new machine.

A rented server has a public address, so do this part before you start any agents on it. SSH and Rex are both reachable only over my private [Tailscale](https://tailscale.com/) network, and the server's firewall blocks everything else. If you do the same, check that you can log in over Tailscale before you close the public SSH port. The `--tailscale` in the first command makes Rex join that network as its own device, and `rex -S devbox server status` shows the link to sign it in. After that, this shows a QR code to scan with the phone or iPad:

```bash
rex -S devbox server tailscale pair
```
 I treat access to it like shell access to my account. Rex's [own docs](https://www.superlogical.com/rex/docs/linux/remote-access.md) say that a connection to a server can do anything that server can.

I only use the phone once in a while, mostly to see whether something finished, answer an agent that's stuck, or tell it to carry on.

## Moving the sessions I already had

I had a lot of sessions open on the MacBook with weeks of context in them, and I didn't want to start those over. Moving them turned out to be less work than I expected.

The agent that set up the server already knew both machines, so I had it work out how to move one session from start to finish. Once that worked I had it turn the steps into a generic skill, which is really one long prompt, that covers Claude Code, Codex, Antigravity and Pi. Then I went through my open sessions and pasted it into each one, and they moved themselves with barely any issues.

This is a shortened version of it:

```text
Move this session to the server and resume it there in Rex.
Keep everything on this machine; delete nothing here.

1. Tell me which CLI you are, your session ID, folder, Rex tab name
   and permission mode.
2. Check the server: free disk, same CLI installed and signed in, and no
   tab with your name already there.
3. List what this session depends on: worktree, uncommitted and untracked
   files, scratchpad, folders outside the repo, browser logins. Mark each
   one as copy, leave here or redo there.
4. Write a handoff note: what moved, what stayed, open questions for me.
5. Recreate the worktree there from the same branch and commit. Send
   uncommitted work as a patch, staged changes included, and compare git
   status on both sides. Don't commit or push just to make the move work.
6. Copy the session file to where the CLI looks for it and compare
   checksums. Never copy credentials, .env files or tokens.
7. Resume it in a new Rex tab with the same name and permission mode.
8. Ask the new session to read the note and check that its files and tools
   are there. Read its answer.
9. Tell me what's still missing. Then I'll close this one.

If any check fails, stop and tell me.
```

<details>
<summary>The full prompt, with where each CLI keeps its session files</summary>

Replace SERVER, SESSION and the paths with your own.

````text
Move this session to SERVER and resume it there in Rex. Keep everything on the Mac; delete nothing here.

SERVER is the machine's SSH name and its Rex host label. SESSION is the Rex session to open the tab in.

1. Identify the session.
   - Which CLI you are (Claude Code, Codex, Antigravity or Pi).
   - Your session or conversation ID and your working directory.
   - Your Rex window name: run `rex whoami --json`, then `rex window ls`. That name is used on the server too.
   - Your permission mode, and whether this session was started in dangerous mode. Check your own mode, and also find your CLI process (`ps -o pid,args -ax`, matching your session or terminal) to see the exact flags it was launched with.
   - Tell me all five before copying anything.

2. Check the server first (`ssh SERVER`).
   - Free disk (`df -h /`).
   - The same CLI is installed and signed in. Compare its version with the Mac's.
   - The same permission flags exist in the server CLI (`<cli> --help`).
   - The Rex session SESSION on SERVER exists. If a window there already has your name, stop and ask.

3. List what this session depends on and how each will be handled:
   - the worktree (branch, uncommitted changes, untracked files);
   - scratchpad or temp files;
   - folders outside the repo;
   - Mac-only things (Chrome profiles, AWS profiles, local services, 1Password items).
   Mark each item as copy, leave on the Mac, or rewrite there. Carry only what's needed: no node_modules, build output, caches or finished subagent logs.

4. Write the handoff note `.handoff/<YYYY-MM-DD>-moved-to-server.md` in the worktree. Include:
   - what moved and what stayed on the Mac;
   - work in progress and open questions waiting on me;
   - that Mac paths (`/Users/me`) are now `/home/me`;
   - that the Mac copy must not be resumed.

5. Set up the worktree on the server at the same path under `/home/me`.
   - Make it from the same branch, or from the same commit if HEAD is detached.
   - Uncommitted work goes over as a patch (`git diff --binary HEAD`, so staged changes are included) plus the untracked files it needs. Apply it, then compare `git status` and the diff on both sides.
   - Don't commit or push to make the move work.
   - Initialize only the submodules the open work needs.
   - Copy the handoff note in and add `.handoff/` to that repo's `info/exclude`.

6. Copy the session files so the CLI can resume them on the server.
   - **Claude Code:** `~/.claude/projects/<encoded cwd>/<id>.jsonl` and `<id>/custom-title.json` go to the project folder for the server path (slashes become dashes). The repo's `memory/` folder goes to the server repo-root project folder: copy it whole if it's missing there, otherwise add only missing files (`rsync --ignore-existing`) and tell me. Resume with `claude --resume <id>`.
   - **Codex:** the rollout file in `~/.codex/sessions/YYYY/MM/DD/` goes to the same relative path. Resume with `codex resume <id>`, run from the new worktree. Never delete or prune `~/.codex/sessions` on either machine.
   - **Antigravity:** find which files under `~/.gemini/antigravity*` hold this conversation. If it can be copied on its own, copy only that and resume with `agy --conversation <id>`. If it sits in a shared database, stop and tell me; don't overwrite anything on the server.
   - **Pi:** find its session store the same way, and stop and ask if it isn't a per-session file.
   - Session files can contain secrets that were printed or pasted. If you know of any in this one, tell me before copying.
   - Compare checksums of every copied file on both sides. Never copy auth or credential files, SSO caches, `.env` files or tokens.

7. Launch it in Rex with the same permission mode it has here.
   - If this session runs in dangerous mode, the one on the server must too. Add the matching flag to the resume command:
     - Claude Code: `claude --dangerously-skip-permissions --resume <id>`
     - Codex: `codex resume --dangerously-bypass-approvals-and-sandbox <id>`
     - Antigravity: `agy --dangerously-skip-permissions --conversation <id>`
     - Pi: look up its equivalent in `pi --help`. If it has none, tell me.
   - Carry any other mode flags you were launched with in the same way (e.g. `--permission-mode`, `--sandbox`, `--mode`, model or effort). If this session is not in dangerous mode, don't add a dangerous flag.
   ```
   rex -S SERVER run -s SESSION --cwd <server worktree> --interactive --keep-open --json -- <resume command with flags>
   rex -S SERVER window rename -s SESSION <new window id> "<same window name>"
   ```

8. Check that it works before anything here is closed.
   - Run `rex -S SERVER capture -b <block>` and confirm the history is visible.
   - Send a prompt with `rex -S SERVER send` and `send-key enter`. It should say the session moved, point at the handoff note, and ask for read-only checks only: the note reads, memory or config loads, `gh` works, and which tools from the note are missing.
   - Capture its reply and confirm it makes sense.
   - Confirm `rex -S SERVER window ls -s SESSION` shows the right name.
   - Confirm the server session runs in the same permission mode: its status line, or `ps` on the server showing the flag.

9. Report:
   - the window name, the permission mode on both sides, and the disk space added on the server;
   - what was left on the Mac;
   - what is still missing on the server.
   Then tell me to close this Mac session.

No installs on the server and no other changes without asking me. Never type credentials. If any check fails, stop and tell me right away.
````

</details>

The new session starts with its full history, and the first thing it does is check that everything arrived. What didn't move were browser logins and a few tools the server didn't have yet, and each session listed those for me at the end.

## Working on another machine from one tab

`rex` commands take `-S` and the name of a machine, so one tab on my laptop can open a session on the server, start something in it, wait for it and read what came out:

<figure class="rx-cast"><div class="rx-ap" data-cast="{static}/images/articles/make-your-laptop-last-longer-with-rex/remote.cast" data-poster="npt:24"></div><noscript><img src="{static}/images/articles/make-your-laptop-last-longer-with-rex/remote.webp" alt="A terminal on a laptop creates a Rex session on a server, runs the tests there, sees them fail with exit status 1, and prints the failing test from the remote pane." loading="lazy"></noscript><figcaption>Running the tests of a toy project on the server.</figcaption></figure>

I rarely type these myself. `rex skill setup` teaches the commands to Claude Code, Codex and the others, so I ask for what I want ("start this on the server in a new worktree and tell me when it's done") and the agent opens the session there with a brief of what to do. They're normal tabs, so I can click into one and see exactly what the agent sees.

Dev servers need one more step, since the browser is here and `localhost` is over there. `rex open http://localhost:3000` on the server forwards the port first and then opens the page in the laptop's browser. When I want to check something from the phone or iPad as well, the agent gives me an address on my private network, so it opens on my own devices and isn't on the public internet.

## Browser, passwords and files

A lot of our work goes through a browser, with Playwright or computer use, and I didn't want to lose that by moving to a server without a screen. So the server runs its own Chrome on a virtual screen, with a profile I signed in to myself. Agents attach to that one instead of starting their own, and when a site needs me I can open the screen over VNC and sign in. My existing workflows still work there.

On the laptop 1Password asks me to approve each time, which doesn't work when the agent is on a server and I'm not looking at it. I made a separate vault for the server and put in only the logins I'm fine with agents using. They read it through a service account that can't change anything and only sees what I've shared with it. They don't have to ask me to unlock it anymore, but it also means nobody asks me before a login is read, so I'm careful about what goes in.

I can copy something to the server with `scp` or `rex cp`, and an agent there can run a small `send-to-mac` script we wrote. It drops the file into a folder that the laptop checks every minute, so the server doesn't need a login on my laptop. We also wrote small wrappers for the clipboard, so I can copy on one machine and paste on the other. I've put [general versions of these scripts](https://github.com/ashwch/dotfiles/tree/main/remote-server) in my dotfiles, with the setup steps.

So that agents know about all this, each one reads a short note about the machine it's on: that this is a server without a screen, which browser to attach to, which vault it can use, and how to get a file to me.

## Agents asking other agents

In the [earlier post](/claude-code-features-you-may-not-have-tried.html) I wrote about Claude Code sessions messaging each other. That only covers Claude, and we also use Codex, Antigravity and Pi. So we built [rex-agents](https://github.com/DiversioTeam/rex-agents), and now any session can find, read or ask any other session in Rex, or start a new one in its own pane when it needs one. It waits if the other agent is in the middle of something, and it won't type over a message you've half written.

Mostly I use it for a second opinion. Here three agents are asked for the most important bug in that toy project:

<figure class="rx-cast"><div class="rx-ap" data-cast="{static}/images/articles/make-your-laptop-last-longer-with-rex/ask.cast" data-poster="npt:45"></div><noscript><img src="{static}/images/articles/make-your-laptop-last-longer-with-rex/ask.webp" alt="One command asks Claude Code, Codex and Antigravity to find the most important bug in a small shopping cart file. All three answer that free shipping uses greater than 5000 instead of greater than or equal to 5000." loading="lazy"></noscript><figcaption>The waiting is shortened. The slowest of the three took about 18 seconds.</figcaption></figure>

All three missed a second bug. `int()` cuts off part of a cent, so an item at 19.99 comes out as 1998 cents. When I tried the same question before recording, Claude picked that one instead, so I read these answers as opinions and still check them.

## Finding out what they left behind

On a laptop you restart every now and then and get your memory back. The server stays up, and within two days there was a pile of things nobody had closed: quiet agents, browsers, dev servers and temporary files.

`btop` shows Chrome using 9 GB, but not which agent opened it or what I'd lose by closing it. I didn't find a tool that did, so we wrote [rextop](https://github.com/DiversioTeam/rextop). It covers every machine I have in Rex, and sorts what holds memory into likely finished, can't tell and in use, with the reason for each.

<figure class="rx-cast"><div class="rx-ap" data-cast="{static}/images/articles/make-your-laptop-last-longer-with-rex/rextop.cast" data-poster="npt:4"></div><noscript><img src="{static}/images/articles/make-your-laptop-last-longer-with-rex/rextop.webp" alt="rextop showing three machines at the top with their free memory, and below them what is likely finished, what it can't tell, and what is in use on the first machine." loading="lazy"></noscript><figcaption>rextop going through three machines. The data is invented.</figcaption></figure>

rextop doesn't stop or close anything itself. Pressing `c` starts an agent with a brief, and that agent checks what's really finished and asks me before it touches anything. On one run it was a shared browser holding 14 GB. The agent said which pages could go, about 5.6 GB worth, and told me not to close the browser itself because other agents were still using it.

The agents also help before it gets that far. Their instructions say that once a piece of work is merged and live, they should offer to clean up its workspace, meaning the worktree, the services and the database. They show me what would be lost and wait for a yes.

If memory still runs out, [earlyoom](https://github.com/rfjakob/earlyoom) is set to start stopping programs when available memory drops below 5% and the swap is in use. It's told to avoid SSH, Rex and the databases and to go for browsers and Node or Python programs first. That can include an agent. It has stepped in on three occasions so far, mostly on browsers, but it also stopped Antigravity and a few Python jobs.

## Keeping both machines the same

I don't want to think about which machine I'm on, so both get their keyboard shortcuts, tools and agent instructions from my [dotfiles](https://github.com/ashwch/dotfiles). A small script checks `main` every 10 minutes on each machine, using launchd on the Mac and a systemd timer on Linux. Most configs are links into that folder, so they change with the pull, and the script then rebuilds the rest. A third machine would only need the same clone and timer.

<figure><a href="{static}/images/articles/make-your-laptop-last-longer-with-rex/staying-the-same.svg"><img src="{static}/images/articles/make-your-laptop-last-longer-with-rex/staying-the-same.svg" alt="A change starts on any machine as a pull request and is merged to main in the dotfiles repository, which holds public files and encrypted private ones. The laptop and the server each pull every 10 minutes, which updates shell, Rex, git and editor settings, agent instructions and guides." loading="lazy" style="width:100%;height:auto;display:block;"></a><figcaption>How a change gets from one machine to the others.</figcaption></figure>

- **Agent instructions.** Claude Code, Codex, Antigravity and Pi each read their own file. All of them are built from one shared file, plus the note about the machine they're on.
- **Guides.** When I correct an agent on something that will come up again, it offers to write it down. If I say yes it goes into a guide, and new sessions on both machines have it soon after the merge.
- **Private files.** The repository is public, so these are encrypted with [sops](https://github.com/getsops/sops) and [age](https://github.com/FiloSottile/age). The key has to be on each machine, so I don't treat them as hidden from the agents there.
- **Tools.** Both machines share one Brewfile, and there's one written rule for how each kind of tool gets installed. Syncing updates the list but doesn't install anything.
- **Local edits.** If the folder is on another branch or has changes that clash, the sync stops and the next shell I open shows a warning.

## What broke

- **Resumed sessions.** Claude Code sessions I brought over from the Mac remembered paths under `/Users/...`, which don't exist on Linux. A link from that path to the Linux home folder fixed it.
- **`open` on the server.** There's no screen there, so `open` and `xdg-open` now call `rex open`, which opens the link or file on the device I'm using. It failed at first because Remote Control has to be turned on in the Mac app's settings.
- **The sync on a timer.** It worked when I ran it and failed under launchd, which doesn't load your shell's environment, so it couldn't find the decryption key. If you write something like this, test it from the timer.
- **Agents after a reboot.** Rex can restart an agent where it left off, but only with the options you've told it to trust. I had to list those for all four tools in the Rex config.

I still use the laptop for work that needs logins I haven't put on the server.

rex-agents and rextop are both open source, and each README has a prompt you can paste into an agent to have it do the setup. If you look at the dotfiles, copy the parts you like instead of running the setup script, because it installs my apps and my git identity.

## Related reading

- [Claude Code features you may not have tried yet](/claude-code-features-you-may-not-have-tried.html)
- [All tools should now have two users](/all-tools-should-now-have-two-users.html)
- [The Shared Workspace That Made AI Actually Useful](/the-monolith-that-made-ai-actually-useful.html)

<div class="article-subtext article-subtext--ai">
  <p class="article-subtext-label">AI writing disclaimer</p>
  <ul>
    <li>The text was drafted and edited with Claude Opus 5.6, from the work it did with me on this setup.</li>
    <li>GPT-6.3 Astra, Claude Fable 5.2 and Gemini Neon reviewed the draft and helped research the hardware reports.</li>
    <li>The diagrams and terminal recordings were also made with Claude Opus 5.6.</li>
  </ul>
</div>

<style>
.rx-cast { margin: 1.5rem 0; }
.rx-cast img { width: 100%; height: auto; border-radius: 8px; }
.rx-ap { border-radius: 8px; overflow: hidden; }
</style>
<link rel="stylesheet" href="{static}/images/articles/your-tools-now-have-two-users/vendor/asciinema-player.css">
<script src="{static}/images/articles/your-tools-now-have-two-users/vendor/asciinema-player.min.js" defer></script>
<script>
window.addEventListener("load", function () {
  if (!window.AsciinemaPlayer) return;
  document.querySelectorAll(".rx-ap").forEach(function (el) {
    AsciinemaPlayer.create(el.dataset.cast, el, { theme: "dracula", idleTimeLimit: 3, fit: "width", poster: el.dataset.poster, terminalFontSize: "13px" });
  });
});
</script>
