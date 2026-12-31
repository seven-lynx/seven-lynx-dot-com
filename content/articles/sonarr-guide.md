---
title: "Sonarr library automation"
slug: "sonarr-guide"
summary: "Install Sonarr, lay out paths once, set a quality profile, and let it watch indexers for new TV episodes."
published: "2026-12-22"
updated: "2026-12-22"
featured: "false"
tags: [sonarr, self-hosted, tutorial]
reading_time: "15"
table_of_contents: "true"
---

## Overview

Sonarr is a PVR for Usenet and BitTorrent users, which is a formal way of saying it collects TV episodes for you. A PVR, or personal video recorder, is software that watches for shows and keeps the files where a media player can find them. Usenet is a network of servers that distribute files, and BitTorrent is a peer-to-peer protocol for the same job, which means the internet has two competing ways of moving a television show and Sonarr babysits both.

Sonarr itself does not host anything. It watches indexers, tells a download client what to fetch, and files the finished download under the right name and folder. It is a manager with a clipboard and no warehouse, and somehow the clipboard does all the work.

The loop matters more than any single screen. Sonarr monitors RSS feeds for new episodes of shows you follow, grabs matches through your download client and sorts and renames them, and can upgrade a file later when a better quality shows up. An RSS feed is a small XML document a site publishes so programs can watch for new items. Sonarr "can monitor multiple RSS feeds for new episodes of your favorite shows," then grabs the matches and sorts and renames them (S7).

The part beginners miss is the direction of that loop. Sonarr does "not regularly search for episode files that are missing or have not met their quality goals," according to the official FAQ. Instead it queries indexers and trackers for "all of the newly posted episodes/newly uploaded releases," compares that stream against the episodes you are missing or want to upgrade, and downloads matches (S3).

That is why a library of any size costs only 10 to 144 queries a day, at an RSS interval of 10 to 120 minutes (S3). Sonarr "will only find releases that are newly uploaded to your indexers" and "will not actively try to find releases uploaded in the past" (S3).

Think of it as a net stretched across a river, not a dredge for the riverbed. The net catches whatever floats by while it is up. If you want an episode that aired three years ago, you have to ask for it with a search, which I cover below.

This guide is written against Sonarr 4 stable, version 4.0.20.3014 (published 2026-09-16), whose API answers v3 (S8, S12). The Sonarr 5 line is prerelease at this snapshot, with v5.0.0.3190 published 2026-12-20 (S9). I wrote this from the official Servarr wiki, LinuxServer image pages, and release feeds on 2026-12-22. No Sonarr container was running on this machine while I wrote it, so any live JSON or screenshots would have to come from your own instance and are marked as gaps.

The interface recognizes two kinds of want. Missing means you have no file for an episode, and upgradable means you have one that a better release allowed by the profile could replace. Sonarr compares the new-release stream against both lists (S3).

Your results depend on choices you control: one consistent path layout, a quality profile you have actually read, and an indexer plus a download client that can talk to Sonarr. Everything else is bookkeeping, and bookkeeping is where most people drown.

## Install it and check the version

Install Sonarr on Windows with the installer or in Docker with a third-party image, then open port 8989. On Windows, Sonarr installs either as a Windows Service or as a system tray application. A service keeps running when nobody is logged in, which sounds like the obvious choice until you need network storage and the service starts acting like the drive is a rumor.

The wiki explains why: "Windows Services cannot access network drives (X:\ mapped drives or \\server\share UNC paths) without special configuration steps," and the Local Service account cannot reach your home directory by default (S5). It advises the tray app if you can stay logged in. The first page is at `http://localhost:8989`, and the quick start uses `http://{your_ip_here}:8989` when the browser is on another machine (S5, S1).

Docker is the usual route on a server. The Sonarr team does not publish an official image, and the wiki names two third-party images: `lscr.io/linuxserver/sonarr` and `hotio/sonarr` (S4). It recommends Docker Compose (a YAML file that describes the container so you can recreate it with one command) and suggests avoiding Portainer for initial setup, because a GUI on top of a container manager is how you get two mystery boxes for the price of one.

The LinuxServer image takes port 8989, the `PUID` and `PGID` environment variables for the user and group it runs as, `TZ` for the time zone used by schedules and logs, and a `/config` volume for the database and settings (S6). A volume here is a host directory mapped into the container, so its contents survive when the container is replaced.

Set `PUID` and `PGID` to the numeric IDs of the host user that owns your media folders, or the container will write files as the wrong user and everyone will have a bad time. The README example looks like this:

```yaml
---
services:
  sonarr:
    image: lscr.io/linuxserver/sonarr:latest
    container_name: sonarr
    environment:
      - PUID=1000
      - PGID=1000
      - TZ=Etc/UTC
    volumes:
      - /path/to/sonarr/data:/config
      - /path/to/tvseries:/tv #optional
      - /path/to/downloadclient-downloads:/downloads #optional
    ports:
      - 8989:8989
    restart: unless-stopped
```

The `restart: unless-stopped` line asks Docker to bring the container back after a reboot unless you stopped it yourself. I would change two things before running that file. The image tag is `latest`, which quietly moves you forward on every pull; pinning a version tag keeps upgrades deliberate. At this snapshot the LinuxServer release tag is `4.0.20.3014-ls10`, published 2026-12-19 (S14). Those `/tv` and `/downloads` mounts are the layout I argue against in the next section, so treat them as placeholders until you read it.

Update Sonarr by pulling a new image and recreating the container. The Servarr Docker guide gives `docker-compose pull` followed by `docker-compose up -d` (S13); Compose v2 spells the same two steps `docker compose pull` and `docker compose up -d`. The Servarr release notes are blunt about the other approach: if you use Docker, update the container image and "Do not attempt to update ... within an existing docker container" (S12). Back up the `/config` volume before any upgrade, because that directory holds the database, the settings, and the API key.

Scripts reach Sonarr through its API. `GET /api` reports the current version, which is v3 on stable 4.x (S12). Authentication accepts an `X-Api-Key` header, an `?apikey=` query parameter, or a Bearer token; the key lives as `ApiKey` in `config.xml` (S12). The API reference is at `https://sonarr.tv/docs/api/` (S11).

I did not capture a live `/api/v3/system/status` response in this session, so I am not printing a sample body here [?]. If you want one, run it against your own instance before pasting it into a script, because a sample you copied from a stranger is just a bug with good posture.

## Lay out paths before touching settings

Decide where files live before you open Settings, because one shared volume is what makes hard links and atomic moves work. A hard link is a second name for the same file on disk; the data occupies space once, and two paths point at it. An atomic move is a rename inside one filesystem, which happens instantly and leaves no half-copied file behind. Docker mounts can quietly turn both into a slow copy while nobody is looking.

The classic symptom is a download client that reports `/torrents/My.Series.2018/` while Sonarr sees `/downloads/My.Series.2018/`. The paths disagree, so Sonarr cannot find the finished file where the client says it is. Mounting `/tv` and `/downloads` as two separate volumes "causes slow moves and doesn't allow hard links because they are considered two different file systems inside the container" (S4). The fix is one volume, conventionally `/data`, holding both the library and the downloads:

```text
/data
  Series
  downloads
    torrents
    usenet
```

The Docker guide makes the same point more strongly. Passing `/tv`, `/movies`, and `/downloads` as separate paths makes them look like different filesystems inside the container even when the host has only one disk. Hard links fail, and an atomic move becomes "a slower and more IO intensive copy+delete" (S13). Pick one layout and use it in every related container so Sonarr and the download client describe the same file with the same path, which is the entire secret and also the least glamorous one.

The point of one mount is not tidiness. It is the only way Sonarr and the download client can agree that two paths name one file. If you inherit a setup where the paths already disagree, Settings > Download Clients has Remote Path Mapping to translate one prefix into another (S4). Treat it as a patch over an inconsistent layout rather than a design, because a patch is what you apply when the design has already fallen down the stairs.

Permissions belong to the same conversation. The LinuxServer images expose variables for the user, the group, and umask, and umask is the mask that decides default permissions for newly created files. The wiki recommends a common group for related containers, and Sonarr needs read and write access to both the download folder and the final library folder (S4).

One rule is worth taping to the monitor. The root folder is the library, the place where Sonarr imports finished episodes for your media player; the wiki warns that it is "NOT where you download files to" and that "Your download folder and media folder can't be the same location" (S1). Under the single `/data` layout, set the root folder to `/data/Series` and point the download client at `/data/downloads/torrents` or `/data/downloads/usenet`.

NFS mounts should use `nolock` and SMB mounts should use `nobrl` (S1). If the user Sonarr runs as cannot write to `/data/Series`, the import fails after the download succeeds, which is a frustrating way to learn about file permissions and a great way to spend a Saturday.

## Media management and naming

Turn on renaming before the first import, because the information you leave out of a filename cannot be recovered later. In Settings > Media Management, enable Rename Episodes and choose naming conventions for Standard shows, Daily shows, and Anime (S1). The wiki points at TRaSH's recommended naming scheme rather than prescribing one pattern. The conventions are editable, so the cheap time to decide is before the first import rather than after a hundred files carry the wrong shape.

The reason is simple: "If you choose not to include quality/resolution or release group, this is information you cannot regain later. It is highly recommended that you include those in your naming scheme" (S1). A release group is the team that encoded and posted a file, usually written in the filename in brackets. Resolution is the pixel size, like 1080p. Neither lives in the episode file's metadata in a way Sonarr can rebuild from the video, so the filename is the only witness in court.

I have not captured the default Sonarr 4 patterns from a live web UI, so I am describing the fields and the rule instead of printing an untested pattern [?]. Open the naming screen in your own instance and read the example preview it shows before you commit to a scheme, because the preview is cheaper than renaming three thousand files by hand.

Two advanced options are worth knowing before the first download finishes. Episode Title Required can be set to "Never" (advanced) so episodes that are still listed as TBA can be imported immediately rather than waiting for a title (S1). "Use Hard links instead of Copy" is also advanced, and the wiki pairs it with TRaSH's hard links guide.

For subtitles and other sidecar files, enable "Import extra files" and add at least `.srt` to the list (S1). A sidecar file is one that sits beside the video and describes it, such as a subtitle track that the player can find. Permissions and mount options from the path section apply here too: the user and group Sonarr runs as need read and write access to the root folder, NFS mounts should use `nolock`, and SMB mounts should use `nobrl` (S1).

If renaming is on and the naming scheme includes quality and release group, the library becomes self-describing. If renaming is off, you are relying on whatever the uploader named the file, which is not a plan so much as a hope with a download bar.

## Quality profiles and custom formats

A quality profile is the rule that decides which releases are wanted and when a better file replaces the one you have. The official advice is to "create your own profiles and only select the Quality Sources you actually want," though several prefilled profiles exist if one happens to fit (S1). Each profile has a unique name, an "Upgrades Allowed" toggle, an "Upgrade Until" quality, and a list of qualities (S2).

The list has rules that are easy to misread. Qualities higher in the list are preferred even when they are not checked. Qualities inside the same group are treated as equal, and only checked qualities are wanted (S2). "Edit Groups" lets you bundle similar sources such as WebDL and WebRip so they do not rank against each other.

With upgrades allowed, a later Bluray-1080p release can replace an earlier WEB 1080p file when `Upgrade Until` includes that quality (S2). Once the file reaches the Upgrade Until quality, Sonarr stops trying to replace it. WebDL is a file downloaded from a streaming service. WebRip is a recording of a stream, and Bluray is taken from a disc.

A group is a set of qualities the profile treats as interchangeable, such as WebDL and WebRip together. A score is a number the profile adds or subtracts when a release matches a custom format, and the sum decides which release wins when quality is equal (S2). If the profile never lists the quality source you actually want, Sonarr will not grab it, however good the release looks, because the profile is the law and the law is a dropdown.

Custom formats sit on top of the quality list. They "allow fine control over release prioritization and selection," are calculated on the fly, and are used inside quality profiles to score releases; the score settings live in the profile (S2). The wiki's standard advice is to add TRaSH custom formats to avoid unwanted downloads.

Two examples it gives are DV (WEB-DL), which avoids Dolby Vision files with a green hue on setups that cannot play them, and BR-DISK, which avoids misnamed disc images (S2). Dolby Vision is a high dynamic range video format; if your player does not support it, the picture can come out badly tinted, as if the actors all auditioned for a swamp.

For a first setup I would keep it small. Pick 1080p WebDL and Bluray, allow upgrades, set Upgrade Until to Bluray-1080p, and leave custom formats for a later afternoon. Twelve mystery groups produce confusion faster than files. The wiki is a full reference when you are ready to tune it, and the Further reading section points at it.

## Connect an indexer and a download client

Sonarr needs at least one indexer and one download client, and both connections are plain API settings you can test. Indexers live under Settings > Indexers, where Usenet and torrent sources are both called "Indexers." Most Usenet indexers need an API key from your profile page on that indexer, which is the boring part of a hobby built on retrieving television.

"Most torrent trackers require Prowlarr or Jackett to be used in Sonarr," and the wiki says to "add at least one indexer in order for Sonarr to work properly" (S1). An indexer is a searchable catalog of posted releases. A torrent tracker is a server that coordinates peers for a torrent, and Prowlarr or Jackett is an indexer manager that exposes trackers to Sonarr through an API it understands.

You can add indexers directly in Sonarr, or add them once in Prowlarr and let it sync them in. Prowlarr's Settings > Apps connects to Sonarr with a sync level of "Add and Remove Only," "Full Sync," or "Disabled"; synced entries arrive in Sonarr named `{Indexer Name} (Prowlarr)` (S15). Which route you take is a setup choice. Prowlarr pays for itself when you run several *arr apps; direct indexers are fewer moving parts for one app.

Download clients live under Settings > Download Clients. Sonarr sends a request with the configured category, monitors active downloads through the client's API, parses the completed filename, and renames or moves it into the library (S1). A category is the label your download client attaches to each download, which is how Sonarr finds the completed files in the right folder.

"Atomic Moves (instant moves) are enabled by default," and the filesystem and mounts must be the same for the completed download directory and the media library. If an atomic move fails, Sonarr falls back to copy then delete (S1).

Torrents add one wrinkle: completed files stay in place so they can keep seeding. Seeding means keeping the downloaded files available to other peers so the torrent stays healthy and the swarm does not die of loneliness. When Sonarr imports one, it hardlinks if the filesystem supports it and copies otherwise, and "Hard links are enabled by default" (S1).

Completed Download Handling has a Remove option; when it is on, Sonarr asks the client to remove the leftover release, and for torrents it removes data only when the client reports seeding complete and the torrent is stopped (S1). That behavior assumes the single `/data` volume from earlier, because a hardlink across two mounts fails and turns into a copy, which is how a clever shortcut becomes a long afternoon.

A missing indexer or a wrong category shows up as a quiet "nothing found" rather than a dramatic error. Checking both connections after you save them is cheaper than wondering why the queue stays empty, and the queue will stay empty with a patience that borders on mockery.

## Import a library and add a show

Library Import matches your existing folders to TVDb entries, and adding one show with Start search is how you reach the episodes RSS will never fetch. Open `Add New` > `Import Existing Series`, review the folder-to-TVDb matches, set monitoring and a quality profile, then press Start Import (S1). TVDb, or TheTVDB, is a community database of TV metadata that Sonarr uses to identify series and episodes.

The wiki is strict about scope: "Library Import is only to be used on an existing organized library and shall not be used on a download folder or to ad-hoc import media" (S1). Review the matches before you start the import, because folder names and TVDb titles rarely agree exactly. If a series fails to match, search by series name or TVDbId. A series needs an English title, must exist on TVDb, and must be a TV series rather than a movie (S3).

For loose episode files, `Wanted` > `Manual Import` handles ad-hoc imports, and `Manage Episodes` on a series page remaps files that Sonarr associated with the wrong episode (S1). Those two tools cover the odd leftovers that do not fit a folder-based import.

Adding a new show is the same question with a checkbox attached. Set the path, the quality profile, and monitoring, then tick "Start search for missing" (S3, S1). That checkbox is what asks Sonarr to search for existing episodes, because the RSS loop only watches new uploads. Without it, Sonarr will happily wait forever for a 2019 episode to be posted again, and it will wait with the confidence of a machine that has never been told no.

A concrete first run looks like this: point the root folder at `/data/Series`, import one small series you already have, add one show you are missing episodes for, and tick Start search for missing. Then check the queue. If files are downloading but never import, the path and permission rules from earlier are the first place to look.

## Further reading

- [Sonarr Quick Start Guide](https://wiki.servarr.com/sonarr/quick-start-guide) - the official setup order, plus the exact warnings about root folders and naming.

- [Sonarr Settings](https://wiki.servarr.com/sonarr/settings) - the full quality-profile and custom-format reference behind my simpler example, plus the rest of the settings a curious reader will eventually poke.

- [Sonarr FAQ](https://wiki.servarr.com/sonarr/faq) - the "Sonarr finds new releases, not old ones" explanation and the TVDb rules.

- [Servarr Docker Guide](https://wiki.servarr.com/docker-guide) - the clearest explanation of why one `/data` volume matters for hard links and atomic moves.

- [LinuxServer docker-sonarr](https://github.com/linuxserver/docker-sonarr) - the compose example and environment variables a Docker reader will copy.

- [LinuxServer Docker Compose notes](https://docs.linuxserver.io/general/docker-compose) - a short introduction for readers new to Compose.
