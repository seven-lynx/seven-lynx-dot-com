---
title: "Radarr library automation"
slug: "radarr-guide"
summary: "Install Radarr, fix the paths, pick a quality profile and availability rule, and let it watch for new movies."
published: "2026-12-22"
updated: "2026-12-22"
featured: "false"
tags: [radarr, self-hosted, tutorial]
reading_time: "14"
table_of_contents: "true"
---

## Overview

Radarr is a movie collection manager for Usenet and BitTorrent users, the film-shaped sibling of Sonarr and the reason your hard drive is making nervous noises. It monitors RSS feeds for new movies, talks to download clients and indexers, grabs matching releases, and renames them on the way into the library. It can also upgrade a library file automatically "when a better quality format becomes available" (S7). The split identity matters: Radarr is a release-stream filter plus a file organizer, and the library is where both show up.

The FAQ is explicit that Radarr "does not regularly search for movie files that are missing or have not met their quality goals." It "fairly frequently queries your indexers and trackers for all of the newly posted movies, then compares that with its list of movies that are missing or need to be upgraded," and downloads matches. That design lets Radarr cover a library of any size with 24 to 100 queries a day, at an RSS interval of 15 to 60 minutes (S3).

"Radarr will only find movies that are newly uploaded to your indexers. It will not actively try to find movies you want that were uploaded in the past" (S3). New uploads are the stream it watches; the past is something you have to request. When you add a movie, the path, profile, monitoring status, and the "Start search for missing movie" checkbox are what decide whether the back catalog gets searched (S3).

An indexer is a searchable catalog of posted releases, and a download client is the program that actually moves bytes, such as Deluge or another BitTorrent client. Radarr never downloads a file itself. It sends the request to the client, watches the client's API for completion, and then organizes the result (S1).

Grabbing and importing are separate steps with a queue between them. The download client finishes a file, Radarr notices through the client's API, parses the filename, and moves the file into the library under the renamed path (S1). This is why the download client and the library must agree on paths: the handoff happens through the filesystem (S1, S4).

Missing and upgradable are two different questions. Missing means no file exists in the library, and upgradable means the file you have is below what the profile allows. Radarr checks the new-release stream against both lists (S3). The wanted list is what makes RSS useful: instead of searching everything, Radarr matches a small stream of new releases against the movies you asked for (S3).

One difference from television is worth stating before you install anything: one Radarr instance stores one type of a given movie. "If you want both a 4k version and 1080p version of a given movie you will need multiple instances" (S7). TV has seasons and episodes; a movie is a single file, so the quality decision is made once per film in a given instance. In practice that means two instances with separate configs and libraries when you want both resolutions, and twice as many places to forget a setting.

There is one small mercy for downtime. If Radarr has been offline, it "will attempt to page back to find the last release it processed" so it does not miss one, provided the indexer supports paging and the gap is not too long (S3). That is a recovery mechanism, not a way to search the archive, so treat it as insurance rather than a time machine.

I wrote this against Radarr 7.1.2.11103, published 2026-12-20, which advertises API v3 (S8, S12). The LinuxServer image tag at this snapshot was 7.0.3.10918-ls331, published 2026-12-14, which is behind the upstream release (S14). No Radarr instance ran while I wrote this, so live JSON and default naming patterns are marked as gaps.

The rest of the article follows the order that causes the fewest wasted evenings: installation, then paths and naming, then quality and availability, then indexers and clients, then import and lists.

## Install it and update it

Install Radarr on Windows with the installer or in Docker with a third-party image, then open port 7878. On Windows, Radarr installs as a Windows Service or a tray application. The same warning as its siblings applies: Windows Services cannot access mapped network drives or UNC paths without special configuration, and the Local Service account cannot reach the user's home directory by default. The wiki recommends the tray app if you can stay logged in (S5).

An access-denied error can point at `C:\ProgramData\Radarr\config.xml`, which is where the configuration lives (S5). The first page is `http://localhost:7878`, and the quick start uses `http://{your_ip_here}:7878` when the browser runs on another machine (S5, S1).

Docker is the common home for a server. The Radarr team does not publish an official image; the wiki names `lscr.io/linuxserver/radarr` and `hotio/radarr`. It recommends Compose and suggests avoiding Portainer for setup (S4). Compose repays the effort at upgrade time: the update is a pull and a recreate, and the same YAML documents the ports and volumes for the next person who reads it.

The LinuxServer image takes port 7878, `PUID`, `PGID`, `TZ`, a `/config` volume, and optional `/movies` and `/downloads` volumes (S6). Set `PUID` and `PGID` to the numeric IDs of the host user that owns the movie folders, because Radarr writes into that library and needs permission to do it. A `/config` volume is the host directory that keeps the database and settings across container rebuilds. Its README example is:

```yaml
---
services:
  radarr:
    image: lscr.io/linuxserver/radarr:latest
    container_name: radarr
    environment:
      - PUID=1000
      - PGID=1000
      - TZ=Etc/UTC
    volumes:
      - /path/to/radarr/data:/config
      - /path/to/movies:/movies #optional
      - /path/to/download-client-downloads:/downloads #optional
    ports:
      - 7878:7878
    restart: unless-stopped
```

Again, the `latest` tag deserves a second look. At this snapshot LinuxServer's latest release is 7.0.3.10918-ls331 while upstream is 7.1.2.11103; a reader who needs a specific upstream fix should check the image tag rather than assume the two move together (S14, S8). That is the container equivalent of buying a ticket for a train that left yesterday.

The v7.1.2 release notes mention a timeout on ffprobe calls, improved Deluge reconnection logic, a fix for filtering the agenda by release types, and TMDb import-list culture fixes (S8). Those are the kind of changes that make version pinning worth the small effort, especially if you have ever watched Deluge reconnect to the afterlife.

Update Radarr by updating the container image. The release notes say: "If you are using docker you will need to update the container image. Do not attempt to update Radarr within an existing docker container" (S8). The Servarr Docker guide gives `docker-compose pull` and `docker-compose up -d` (S13); Compose v2 spells those same two steps with spaces instead of hyphens: `docker compose pull` and `docker compose up -d`. Back up `/config` first, because it holds the database and settings.

For scripts, the API is v3 and its reference is at `https://radarr.video/docs/api/` (S11). The API key is available from Settings > General and is stored as `ApiKey` in `config.xml`; authentication accepts an `X-Api-Key` header or an `?apikey=` query parameter (S12). No live response from `/api/v3/system/status` or `/api/v3/movie` was captured for this article, so I am not showing one [?].

## Fix the paths before settings

Keep the library and the download folder under one mount, because Docker treats two mounts as two filesystems and hard links stop working. The wiki's Docker page describes the failure directly: mounting `/movies` and `/downloads` separately "causes slow moves and doesn't allow hard links" (S4). The Docker guide adds that paths such as `/tv`, `/movies`, and `/downloads` make a single host filesystem look like several inside the container, so an atomic move turns into a copy plus delete (S13).

A hard link is a second name for the same file on disk, and an atomic move is an instant rename inside one filesystem. The recommended shape is one `/data` volume with the library and the downloads under it:

```text
/data
  Movies
  downloads
    torrents
    usenet
```

Use the same layout in the download client and in Radarr so both describe a file with the same path. If they disagree, Settings > Download Clients has Remote Path Mapping to translate one prefix into the other, and the wiki offers it as the fallback when the layout advice was not followed (S4).

Remote Path Mapping is the patch for a client that reports a prefix which does not exist inside Radarr's view of the filesystem. Related containers should share a group, and Radarr needs read and write access to the download folder and the final library folder (S4). A hard link also lets the download keep seeding while the library points at the same bytes, which is why torrent users care about this layout in particular and why one wrong mount turns into a week of reading logs.

The root folder is the media destination, and it cannot be the same place as the download folder: "Your download folder and media (library / root) folder can't be the same location" (S1). The user and group Radarr runs as need read and write access to that root folder. NFS mounts need `nolock` and SMB mounts need `nobrl` (S1).

If an import fails after a successful download, check path agreement, write permission, and mount options before you touch the database. This ordering is not superstition. A path mismatch and a permission error look almost identical in the log from across the room, which is the log equivalent of two suspects with the same alibi.

## Movie management and naming

Renaming is where Radarr decides what your library looks like five years from now, and the settings are all in one screen. In Settings > Media Management you can turn Renaming on or off, choose what happens to illegal characters (`\ / < > ? * | "`), decide how colons in movie filenames are handled, and pick the movie file naming convention plus the movie folder convention (advanced) (S1). The wiki points to TRaSH's recommended naming schemes rather than prescribing one format (S1).

The illegal-character and colon settings exist because Windows and Unix disagree about what a filename may contain. A movie title with a colon, a question mark, or a slash has to be rewritten before it can be a folder on common filesystems. Radarr lets you choose the replacement, so the name stays recognizable instead of turning into a string of placeholder characters that look like a ransom note from a printer.

The names are also what your media player reads later, so a filename that carries the year and resolution pays off when you are looking for a specific copy. I have not captured the default Radarr naming patterns from a live instance, so verify the tokens in the UI before copying a scheme wholesale [?].

Two import options matter. "Use Hard links instead of Copy" is advanced and paired with TRaSH's hard links guide, and "Import Extra Files" imports matching sidecars such as subtitles and `.nfo` files after import (S1). An `.nfo` file is a small text file that media players and library tools read for description or metadata.

File management has a feature that has surprised more than one person: "Movies deleted from disk are automatically unmonitored in Radarr," so a file you remove is not downloaded again by the next search (S1). If you want a safety net, an advanced option sets a recycle bin location for deleted files, and another sets how old a file can be before permanent deletion (S1).

Deleting a file to free space and watching Radarr fetch it again is a rite of passage, and the recycle bin is the cheaper way to avoid it, unless your rite of passage budget is unlimited.

## Quality profiles, custom formats, and minimum availability

A quality profile sets the wanted qualities and the upgrade rule, while Minimum Availability decides when a movie is old enough to look for. Radarr's quick start suggests creating your own quality profiles and selecting only the quality sources you want, though prefilled profiles exist (S1). The profile also carries a name, an Upgrades Allowed toggle, an Upgrade Until quality, a quality list, a Language field, and a Custom Format score that you will eventually stop ignoring (S2).

The quality list works like the one in Sonarr. Qualities higher in the list are preferred even when they are unchecked, qualities in a group are treated as equal, and only checked qualities are wanted. With upgrades allowed, a later Bluray-1080p release can replace a WEB 1080p file if Upgrade Until includes that quality (S2). Radarr sums custom-format scores and grabs a new release when the score improves at the same or better quality (S2).

A release is one posted copy of a movie. Its filename usually carries the source and resolution, plus the release group. Language restricts grabs to a spoken language (S2). The Custom Format score changes the wanted set for future grabs (S2).

WebDL is a file downloaded from a streaming service, WebRip is captured from a stream, and Bluray comes from a disc. If a profile never checks a quality, Radarr will not grab it, however good the release looks, because the checkbox is the whole government.

A group is a set of qualities the profile treats as equal, and a custom format is a rule that recognizes a release trait and adds or subtracts points. Custom formats are the mechanism behind most of the fine-grained rules people copy from community guides, but the default profile is where to start.

Minimum Availability is the setting that trips up new users because it sounds like a status rather than a date rule. There are three choices (S3):

- **Announced**: the movie is available as soon as it is added; the FAQ marks it "not recommended."

- **In Cinemas**: available at the theatrical date; also "not recommended."

- **Released**: available when the Blu-ray or streaming release happens, using the digital and physical dates on TMDb; the FAQ calls this "recommended."

The FAQ recommends pairing Released with an Availability Delay in Settings > Indexers of `-14` or `-21` days (S3). That delay is configured in Settings > Indexers, separate from the quality profile. The negative delay lets a release that appears in the indexers a little before the listed street date still be grabbed. If TMDb has no date, Radarr assumes 90 days after the theatrical date for the web or physical release (S3). TMDb, or The Movie Database, is the metadata source Radarr matches movies against.

One piece of lore from the FAQ is worth keeping: "Generally Quality Trumps All. If you wish to have Quality not be the main priority you can merge your qualities together" (S3). A profile is a preference order, and Radarr will follow it literally. That is the point, and it is also why a profile copied without reading it can produce results you did not expect, like a recipe that calls for a cup of salt.

For a first profile I would pick a 1080p target, allow upgrades, set a sensible Upgrade Until, and leave the language and custom-format settings at their defaults until a specific annoyance shows up. A profile is easier to debug when you changed one thing at a time.

## Indexers and download clients

Radarr needs at least one indexer, and the connection screen is the same shape as Sonarr's. Settings > Indexers holds Usenet indexers and torrent trackers; a Usenet indexer generally needs an API key from your account page, and a torrent tracker usually needs Prowlarr or Jackett in front of it (S1). Prowlarr can sync indexers into Radarr from its Settings > Apps screen. The sync levels are Add and Remove Only, Full Sync, and Disabled, and synced entries get a `(Prowlarr)` suffix (S15).

Download clients are under Settings > Download Clients. Radarr sends the request with a category, monitors the download through the client's API, parses the completed filename, and renames and moves the file into the library (S1). Atomic moves and hard links are on by default and need the same filesystem or mounts, which is the path section again. For torrents, completed files stay in place for seeding and are hardlinked on import when the filesystem allows it (S1).

A category is the label your download client puts on a download so Radarr can find it in the right folder after the client finishes. A wrong category produces a download that runs but never gets imported, which is a thrilling way to fill a disk with files nobody will ever watch.

If you use Prowlarr, remember that its sync can overwrite some indexer settings in Radarr and that category support has to line up; Prowlarr's own quick start covers the sync screen field by field. Direct indexers are fine for a single app, while Prowlarr is the better fit when several apps share the same trackers.

Either way, a green check in another tool proves only that the other tool can reach the indexer, and tells you nothing about the app in front of you. At least one indexer is required; with none configured, search screens have nothing to query (S1).

## Import a library, add a movie, and use lists

Importing an existing library matches folders to movie entries, and adding one movie with Start search handles the back catalog that RSS ignores. Choose `Import Existing Movies`, or `Import` from the sidebar, review the matching of existing movie folders, set monitoring and availability, and import (S1). The wiki limits this to an organized library, not a download folder.

Adding one movie by hand uses the same fields as the import: path, quality profile, and monitoring. Tick "Start search for missing movie" and Radarr will search for existing releases (S3). Without that checkbox, Radarr watches for new uploads and waits. A movie that was released last year will not be found by the RSS loop, which is why the checkbox exists.

Review the folder matches before starting a library import, because a wrong match moves files into the wrong movie and then you get to explain the plot of the wrong film to your media player.

Lists extend the wanted set without your having to type each title. Radarr's FAQ says lists follow a source such as Plex, can assign a quality profile and add and monitor automatically, can sync one Radarr to another, and can import a Plex watchlist (S3). Lists can come from Plex, Trakt, TMDb, another Radarr, or a Plex watchlist, and each list can carry a quality profile so additions land in the right bucket (S3). A list is a source of future additions, not an immediate download order.

The same page carries a warning worth repeating: "If done improperly lists can wreak havoc on your library by adding many movies you have no intention of watching" (S3). That is the polite version. The impolite version involves a queue full of direct-to-video sequels and a long evening of clicking Remove.

A list adds movies to the library's wanted set; it does not promise a download, because the release still has to appear in an indexer. My first run would be small and boring. Import a handful of movies you already own, add one movie with Start search for missing movie ticked, and leave lists alone until the queue is clean.

Once the library imports reliably and the downloads land in the right folder, a Plex watchlist is a reasonable next experiment. If the queue fills with films you have never heard of, you already know which feature to turn off, and you have learned something about your friends' taste in movies.

## Further reading

- [Radarr Quick Start Guide](https://wiki.servarr.com/radarr/quick-start-guide) - the official install-to-first-movie order and the exact media-management settings.

- [Radarr FAQ](https://wiki.servarr.com/radarr/faq) - the RSS loop, Minimum Availability options, and the Lists warning in one place.

- [Radarr Settings](https://wiki.servarr.com/radarr/settings) - the full reference for quality profiles, custom formats, and naming, which is the screen you will revisit the moment a download looks wrong.

- [Servarr Docker Guide](https://wiki.servarr.com/docker-guide) - why one `/data` volume and matching paths prevent failed hard links.

- [LinuxServer docker-radarr](https://github.com/linuxserver/docker-radarr) - the compose example plus the ports and environment variables, and the README tab you will leave open while wondering why PUID matters.

- [Radarr API docs](https://radarr.video/docs/api/) - the v3 API reference for any automation the article shows.
