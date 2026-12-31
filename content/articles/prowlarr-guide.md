---
title: "Prowlarr indexer and app setup"
slug: "prowlarr-guide"
summary: "Add indexers once in Prowlarr, define a sync profile, and push them into Sonarr and Radarr without retyping API keys."
published: "2026-12-22"
updated: "2026-12-22"
featured: "false"
tags: [prowlarr, self-hosted, tutorial]
reading_time: "14"
table_of_contents: "true"
---

## Overview

Prowlarr is an indexer manager and proxy that holds your indexer definitions in one place and syncs them into the *arr apps. The README calls it "an indexer manager/proxy built on the popular *arr .net/reactjs base stack to integrate with your various PVR apps," supporting torrent trackers and Usenet indexers (S7). That sentence is doing a lot of work, like a job description that lists four jobs and one of them is unclear.

The *arr apps are a family of media automation servers, with Sonarr for television and Radarr for movies. An indexer is a searchable catalog of posted releases, and a tracker is the BitTorrent site that coordinates the peers sharing a torrent.

It integrates with the other apps in the family, including Sonarr and Radarr, with "no per app Indexer setup required" (S7), which is the entire sales pitch in eight words. A PVR is a personal video recorder, software that collects video for later viewing, and the phrase covers most of what these apps do.

The useful mental model is a registry with a delivery van. Prowlarr stores the name, the URL, the credentials, the categories, and the tags for each indexer, tests it, and copies the entry into each app according to a sync policy. It does not download media, and it is not your library, so do not ask it to hold the remote.

Sync means Prowlarr copies the indexer definition into an app; the app then queries the indexer itself using the details Prowlarr supplied. Synced entries arrive with a `(Prowlarr)` suffix so you can tell them apart from entries added by hand (S1). The wiki puts the app side plainly: "Prowlarr is where you will add the applications that use Prowlarr (Radarr, Sonarr, Lidarr, Readarr, etc.) and how they stay in sync with Prowlarr" (S2).

You can search directly in Prowlarr, but most people let the apps do the daily searching, and that difference matters for download clients later. Prowlarr is optional for one app with two indexers. It starts paying rent when two or more *arr apps point at the same trackers, because each indexer is typed once and its credentials stop living in three places.

Most failures I would expect a beginner to hit are mismatches rather than bugs: the wrong URL or port, the wrong API key, a missing tag, or a category the target app does not accept. Keep those four in mind and the rest of this guide is configuration, which is the nicest thing you can say about a guide.

This is written against Prowlarr 3.2.1.5871, published 2026-12-20, with API v1 (S8, S12). The LinuxServer image tag at this snapshot is 3.2.1.5871-ls174, published 2026-12-22 (S14). No Prowlarr instance ran on this machine while I wrote this, so app-sync screens and icons, along with log strings, were not observed live and are marked as gaps.

## Install Prowlarr

Install Prowlarr on Windows or in Docker, open port 9696, and give it a `/config` volume. On Windows, Prowlarr installs as a service or a tray application.

The service warning is the same one the other *arr apps carry: Windows Services cannot access mapped network drives or UNC paths without special setup, and the Local Service account cannot reach the user's home directory by default. The wiki advises the tray app if you can stay logged in (S5).

Access errors can mention `C:\ProgramData\Prowlarr\config.xml` (S5). The first URL is `http://localhost:9696`, and the quick start uses `http://{your_ip_here}:9696` when the browser runs on another machine (S5, S1).

There is no official Docker image. The wiki names `lscr.io/linuxserver/prowlarr` and `hotio/prowlarr`, suggests Compose, and discourages Portainer for setup (S4). Compose is a YAML file that describes the container, so recreating it is one command. A volume is a host directory mapped into the container, and the `/config` volume is the host directory that keeps the database and settings across container rebuilds.

The LinuxServer image needs port 9696, `PUID`, `PGID`, `TZ`, and a `/config` volume (S6). Its README example:

```yaml
---
services:
  prowlarr:
    image: lscr.io/linuxserver/prowlarr:latest
    container_name: prowlarr
    environment:
      - PUID=1000
      - PGID=1000
      - TZ=Etc/UTC
    volumes:
      - /path/to/prowlarr/data:/config
    ports:
      - 9696:9696
    restart: unless-stopped
```

Prowlarr needs no media mounts for its core function. The `/config` volume holds the database and settings, while the media library and download client relationship live in the *arr apps unless you also search directly inside Prowlarr. That makes it the lightest container of the family, which is a nice change from mounting three terabytes of television.

Set `PUID` and `PGID` to the host user that should own the config files, and a version tag rather than `latest` if you want upgrades to be a decision rather than a surprise. The `restart: unless-stopped` line brings the container back after a reboot unless you stopped it yourself.

Update Prowlarr by updating the container image. Its release notes repeat the rule: "Do not attempt to update Prowlarr within an existing docker container" (S8). The Servarr Docker guide commands are `docker-compose pull` and `docker-compose up -d`, or `docker compose pull` and `docker compose up -d` under Compose v2 (S13). Back up `/config` before the pull, because that directory is the database and the settings. Without that volume, a recreated container starts empty, which is a memorable way to learn where your indexer list lived and a terrible way to learn it.

Automation talks to Prowlarr through API v1. The key is `ApiKey` in `config.xml`, and authentication accepts an `X-Api-Key` header or an `apikey` query parameter (S12). The reference is at `https://prowlarr.com/docs/api/` (S11). No live API call was made while I wrote this, so any script output in your own instance is still unverified here [?].

## Add indexers once

Add each indexer under Indexers with the plus button, test it, and save when green. The quick start says the first thing to set up in Prowlarr is indexers: "You will add each indexer individually to Prowlarr. Click Indexers, then +" (S1). All addable Usenet and torrent indexers appear in a searchable list. If the one you want is missing, add `Generic Newznab` for Usenet or `Generic Torznab` for torrents instead (S1, S15).

Newznab and Torznab are API conventions that indexers use to expose search results, and a generic entry lets you paste the URL and key yourself. A tracker that speaks neither convention needs one of the named definitions or it will not work with Prowlarr at all.

An API key is a long string the indexer issues for your account, which is different from your login password even when the indexer also has one. A tag is a free-form label that matches indexers with apps, with proxies, or with default download clients (S1).

The form has a long tail of fields, and the quick start describes most of them (S1):

- **Name** and **Enable**: the label, which gains a `(Prowlarr)` suffix when synced, and the on-off switch.

- **Redirect**: hand the grab link straight to the app instead of proxying through Prowlarr; only a couple of indexers need it to avoid a ban.

- **Sync Profile**: the policy that controls which search types the synced entry gets; the Standard profile exists by default.

- **URL** and **Download Link**: the indexer address, or blank for its default, and the link type for torrent indexers.

- **API Path** (advanced): usually `/api`.

- **Credentials**: the API key, RSS key, session ID, a cookie, or a username and password from the indexer's own profile or security page.

- **Additional Parameters** (advanced), **VIP Expiration** (an ISO date with one week of notice), and **Tags**.

- **Query Limit** and **Grab Limit** (advanced): the indexer's daily limits; exceeding a grab limit can trigger an unhandled exception in the *arr apps.

- **Seed Ratio** and **Seed Time** for torrent indexers, and **Indexer Priority** from 1 to 50, where 1 is highest and priorities sync to the apps.

Then test. The quick start is direct: "Test your entry. If a green check-mark appears, you can save your entry... If it fails, you will need to check your log for the error (URL, API Key, etc.)" (S1).

The test sends sample queries through the entry as configured, so it catches a bad URL or key before an app trusts the indexer. A failed test is the cheapest error you will see all week, because it happens before any app depends on the entry. If a generic entry passes, it behaves like any named indexer once saved. The name field is what appears in the apps after sync.

Tags are the connective tissue. The quick start says they "specify default download clients, specify Indexer Proxies, specify indexers to applications or just to organize your indexers" (S1). Add a tag now if you already know which app should see the indexer. Retrofitting tags later works too, but it is another pass through the list, and matching tags is one of the rules sync checks.

Priority is worth a thought before you import a dozen trackers. Because priorities sync to the apps, a low number on a favorite tracker tells the app to try that one first (S1). Limits are the other guardrail: if an indexer has a daily grab limit, filling in Grab Limit keeps the *arr apps from running past it and tripping the unhandled exception the quick start warns about.

## Define sync profiles

A sync profile decides which kinds of search an app is allowed to run against an indexer. Each profile has a name, an Enable RSS switch, an Enable Interactive Search switch, an Enable Automatic Search switch, and a Minimum Seeders value for *arr grabs (S1). RSS is the background feed that catches new releases, interactive search is the manual search button in an app, and automatic search is the scheduled search an app runs when it is looking for something specific.

The default Standard profile is enough for a first setup. Seeders are the peers that hold a complete copy of a torrent, and a minimum seeder count keeps an app from grabbing a torrent that nobody can finish. A second profile is handy for a low-priority tracker where you want a higher minimum, or for a tracker you want to expose only to interactive searches.

A simple second profile might be named Slow and set a higher Minimum Seeders for a tracker you do not want the apps to grab from unless a healthy copy exists. The Standard profile stays as it is, and only the indexers that need the stricter rule point at Slow. Create profiles under Settings > Apps as the quick start notes, then pick one on each indexer's form.

Change a profile and the next sync pushes the new behavior to every app that uses it, whether that app asked for the new behavior or not. That is convenient, and it is also why I would not edit the Standard profile on your first day. Make a new one if you want different behavior, and you can always point the indexer back, like returning a borrowed lawnmower to the neighbor who definitely noticed.

## Connect Sonarr and Radarr

Connect each app under Settings > Apps with the app's URL and API key, its sync level, and matching tags. Click `Settings` > `Apps`, then the plus button; all supported programs are listed. Add each installed app, and add each instance separately if you run more than one (S1). The fields the quick start and settings page describe are (S1, S2):

- **Name**: what the app entry is called in Prowlarr.

- **Sync Level**: `Add and Remove Only` updates the app when you add or remove an indexer, and disables an indexer in the app if it is down at sync time. `Full Sync` keeps the app's indexers fully in sync and overwrites most Prowlarr-managed settings, including user-selected categories in Prowlarr, without touching settings Prowlarr does not manage. `Disabled` turns indexer sync off.

- **Tags**: if the app carries a tag, only indexers with that tag are used for it.

- **Prowlarr Server**: the URL the app uses to reach Prowlarr, including `http`, the port, and the URL base if one is set. With a reverse proxy, a missing base URL breaks every synced indexer.

- **Application Server**: the app's URL including port and base URL.

- **API Key**: the app's own API key, found under Settings > General in that app.

- **Sync Categories** (advanced): which categories to sync; the *arr apps only accept indexers whose test queries return results in at least one configured category.

A reverse proxy is a server that sits in front of an app and forwards requests to it, usually adding HTTPS. When one is in the path, the URL base tells Prowlarr which prefix leads to the app. Leave it out and the synced entries point at the wrong address, which is a fun way to discover that every indexer has the same imaginary problem.

Tags can also be read as a simple allow list. Tag a television-only indexer `tv` and tag Sonarr `tv`, and Prowlarr offers that indexer only to Sonarr (S1). If the app carries no tag, the tag filter does not apply to it, which is the usual setup for a single app.

The Prowlarr Server URL is what the app uses to reach Prowlarr, while the Application Server URL is where Prowlarr reaches the app, so both addresses have to be reachable from the other side (S1, S2).

On save, Prowlarr syncs the indexers to the app, and each entry arrives named `{Indexer Name} (Prowlarr)` (S1). The suffix is useful when troubleshooting because it separates synced entries from the ones you added by hand years ago and forgot about.

Sonarr must be version 3 or newer; Prowlarr does not sync to Sonarr v2 (nzbdrone), which has been end-of-life since March 2021 (S16). The API key is the one place I would slow down: use the target app's key from Settings > General, not Prowlarr's key, because they are different keys with different jobs. Swapping them produces a connection error that looks like a URL problem, and then you spend an hour fixing a URL that was never broken.

Add and Remove Only is the gentler choice when you want the app to keep its own category tweaks, while Full Sync is for setups where Prowlarr is the only place you edit indexers. If multiple instances of one app exist, each gets its own entry and its own API key (S1).

After the first sync, go into the app and disable the non-Prowlarr copies of the same indexers, because duplicates are a billing error waiting to happen. The quick start says to disable them first, then delete the old entries once everything works (S1). Keeping duplicates enabled means the app queries each indexer twice, which is a quick way to hit rate limits and a slow way to wonder why your query count is high.

## Verify the sync, then troubleshoot it

A sync is working when the indexer appears in the target app with the `(Prowlarr)` suffix and the app can test it. Use the Apps screen's Test All Apps and Sync App Indexers actions, then open Sonarr or Radarr and look at its indexer list (S1). If an app entry is missing, run through the failure checklist from the FAQ before changing anything else (S16):

1. Prowlarr only syncs to Sonarr v3 or newer; Sonarr v2 has been end-of-life since March 2021.

2. The app's sync level is not Disabled.

3. Tags match, or neither the app nor the indexer carries a tag.

4. The indexer's categories overlap what the app accepts; a TV-only indexer will not sync to Radarr.

5. Required category support is selected in the app's advanced settings.

The category rule explains most "my indexer did not arrive" cases. A capability is what an indexer can search for, such as television or movies, and indexers sync by capability and category. A television-only tracker has nothing to offer a movie manager (S1, S16). If Sonarr shows an indexer but Radarr does not, that is often correct behavior rather than a fault, which is the rare kind of bug report where the software is right and the human is simply disappointed.

The Prowlarr server and application server URLs are the other common culprit, especially behind a reverse proxy, where a missing URL base produces broken entries that look fine in the list (S1). Check the scheme, the port, and the URL base against what the browser uses to open each app.

One more check belongs here: after a sync, test an indexer from inside the app, not only from Prowlarr. A green check in Prowlarr proves Prowlarr can reach the indexer.

It says nothing about whether Sonarr can reach Prowlarr and the indexer through the address you gave it. Two independent checks for two independent hops is the fastest way to localize a failure, and it beats changing five settings at once and calling it debugging. If you change tags or sync level later, run Sync App Indexers again and recheck the app list.

## Prowlarr searches, download clients, and proxies

Download clients in Prowlarr exist for searches run inside Prowlarr and do not sync to the apps. The quick start says it directly: "If you intend to do searches directly within Prowlarr, you need to add Download Clients. Otherwise, you do not need to add them here." For searches from the apps, the download clients configured there are used instead (S1).

The FAQ adds that download clients "are for Prowlarr in-app searches only and do not sync to apps. There are no plans to add any such functionality" (S1).

The practical consequence is small and easily missed: adding a download client in Prowlarr does not fix a missing download client in Sonarr or Radarr. If you never search inside Prowlarr, you can skip Download Clients entirely and keep managing them per app, which is one less place to forget a password.

Proxies are the other settings under Settings > Indexers. Prowlarr supports a proxy setting, FlareSolverr, an HTTP proxy, Socks4, and Socks5 (S2). HTTP and SOCKS are proxy protocols, which means Prowlarr sends the indexer request through another host.

FlareSolverr is a helper service for indexers that present a Cloudflare challenge. To use it, add FlareSolverr as a proxy under Settings > Indexers, give the proxy a tag, and give the same tag to the indexer. Settings > Indexers collects the indexer proxies, while Settings > Apps holds sync profiles and app entries, so keep the two screens straight when hunting for a setting, because they are one tab apart and a universe apart in purpose.

The tags must match, Cloudflare must actually be detected for FlareSolverr to be used, and a FlareSolverr proxy with no tags is disabled (S15). "For FlareSolverr to return valid cookies to Prowlarr, the same IP address must be used by both. This includes use of a proxy or VPN," and IPv6 may need to be disabled (S15). I did not fetch a FlareSolverr version or compose file for this article, so check its own documentation before you copy a container recipe [?].

If an indexer passes its test and then fails during an app search, the tag chain is the first thing I would inspect: the indexer's proxy tag, the proxy's tag, and the tag on the app if you use one. Tags are easy to add and easy to forget on one side of the connection. A proxy tag mismatch is quiet by design, because an untagged FlareSolverr proxy is simply inactive (S15).

## Further reading

- [Prowlarr Quick Start Guide](https://wiki.servarr.com/prowlarr/quick-start-guide) - the flow for adding an indexer, adding an app, and syncing profiles, with the official field descriptions.

- [Prowlarr Settings](https://wiki.servarr.com/prowlarr/settings) - Applications and proxies, plus the full general settings reference.

- [Prowlarr FAQ](https://wiki.servarr.com/prowlarr/faq) - the sync failure checklist and the FlareSolverr tag and IP rules, which between them explain most of the quiet failures.

- [LinuxServer docker-prowlarr](https://github.com/linuxserver/docker-prowlarr) - the compose example plus the port and environment variables.

- [Prowlarr supported indexers and applications](https://wiki.servarr.com/prowlarr/supported) - the official lists to check before assuming a tracker is supported.

- [Prowlarr API docs](https://prowlarr.com/docs/api/) - the v1 API reference for automation.
