---
title: "Docker Compose for self-hosting"
slug: "docker-compose-self-hosting"
summary: "Use Docker Compose to define, start, update, and back up a small self-hosted service stack from one YAML file."
published: "2026-12-22"
updated: "2026-12-22"
featured: "false"
tags: [docker, self-hosting, compose]
reading_time: "14"
table_of_contents: "true"
---

## Overview

Docker Compose is the tool that turns a written description of your services into running containers, which is either liberating or the beginning of a long argument with YAML. A container is one running instance that Compose creates from a service, and an image is the packaged software named by the service's image field. A service is one entry under services in the Compose file, with its image and the settings that apply to it.

Docker's docs describe Compose as "a tool for defining and running multi-container applications" and say it simplifies control of an application stack by managing its services and networks in one YAML configuration file, with volumes included. YAML is a plain-text format that uses indentation for nesting. That is why every Compose file looks like a small outline, and why one stray space can bring down the whole civilization.

The same docs say Compose works in production and staging, in development and testing, and in CI workflows. It manages the lifecycle by starting and stopping, rebuilding, checking status, streaming logs, and running one-off commands on a service. That is a lot of verbs for a text file, and the text file deserves them.

Without a file like this, a self-hosted stack becomes a pile of `docker run` commands and memory. Compose keeps the wiring in version control, so a fresh host needs the file and the data rather than a shell history. For one small server, a single file is easier to review than a shell history, which is also true of a grocery list compared to a ransom note.

The angle here is practical. Compose makes a self-hosted stack into one declarative file plus a short lifecycle. Reliability comes from three choices you make up front: where state lives, how configuration is injected, and how startup and restart are handled. Those choices survive updates; a clever one-liner does not, no matter how smug it looked in the chat window.

I ran the commands shown below on a Windows host on 2026-12-22. The examples use Linux-style bind paths and the Docker CLI, so treat the host layout as aimed at a Linux server or a Linux VM even though the version check ran on Windows. The Docker Engine was not running during that session, so no containers were started. Where a detail was not verified, I mark it `[?]`.

## Check your install and write a minimal compose.yaml

Start with the client versions. On this machine, `docker --version` printed "Docker version 29.9.2, build a82e528" and `docker compose version` printed "Docker Compose version v5.6.1". The GitHub release for docker/compose was v5.8.1, published 2026-11-27, and the latest moby release was docker-v29.10.2, published 2026-12-10, when I queried both on 2026-12-22. Both local versions were slightly behind, which is normal and means the updates have not started their sit-in yet.

Use the plugin form `docker compose` with a space. Older docs and older installs use the hyphenated `docker-compose` binary, and the two forms can differ in version. Next run `docker info`; if it prints no server section, the Docker Engine service is not running and `docker compose up` will fail even when the file is valid. A valid file cannot fix an engine that is asleep on the couch.

The top-level `version` key is a common trap in copied examples. Docker's reference says the property "is only informative and you'll receive a warning message that it is obsolete if used," and that Compose "always uses the most recent schema to validate the Compose file, regardless of the version field." Delete any `version: "3.8"` line from examples you copy, unless you enjoy being scolded by a YAML parser.

Here is the smallest useful file I tested. It defines a project name, one service, a published port, a named volume, and a restart policy:

```yaml
name: demo
services:
  web:
    image: nginx:1.27
    ports:
      - "8080:80"
    volumes:
      - webdata:/usr/share/nginx/html
    restart: unless-stopped
volumes:
  webdata:
```

The top-level `name` sets the project name, which Compose also exposes for interpolation as `COMPOSE_PROJECT_NAME`. The `ports` entry maps host port 8080 to container port 80, the port the nginx process listens on inside the container. The `volumes` entry mounts a named volume at `/usr/share/nginx/html`, which is where this image serves its web files.

Validate the file with `docker compose -f compose.yaml config`. The docs describe this command as parsing and rendering the Compose file in canonical format, merging files set by `-f` flags, resolving variables, and expanding short notation. On my test file it exited 0 and printed:

```yaml
name: demo
services:
  web:
    restart: unless-stopped
    image: nginx:1.27
    networks:
      default: null
    volumes:
      - type: volume
        source: webdata
        target: /usr/share/nginx/html
        volume: {}
    ports:
      - mode: ingress
        target: 80
        published: "8080"
        protocol: tcp
networks:
  default:
    name: demo_default
volumes:
  webdata:
    name: demo_webdata
```

Three things in that output are worth reading closely. The short port string became a full object with fields for mode and target, plus published and protocol. The named volume became `demo_webdata`, prefixed with the project name. And a default network named `demo_default` appeared even though the file never declared one.

Read the config output as a sanity check on your own mental model. If a volume you expected to be a bind mount shows `type: volume`, your path was parsed as a named volume. If a port looks wrong, the target and published values sit side by side. The command merges `-f` files and resolves variables, so it also shows what a production override will do before anything starts.

`docker compose config --quiet` validates without printing, and `--format json` is available for machine consumption. The command ran without the Docker Engine because it only evaluates the file. That also means the image tag `nginx:1.27` was parsed but never pulled in this session `[?]`; treat the tag as unverified until you run a real pull. A config file can describe a beautiful house that has never been built.

One more practice: validate before every `up`. It catches a bad indentation or a missing key while the error is still about text, not a half-started stack.

## Persist state: named volumes, bind mounts, and backups

Docker's volumes page defines volumes as "persistent data stores for containers." It adds that Docker creates and manages them, and calls them "the preferred mechanism for persisting data generated by and used by Docker containers" and says they are "easier to back up or migrate than bind mounts." A bind mount is a host directory mapped straight into the container path, so the files live wherever you put them on the host.

The trade-off is stated plainly on the same page. Volumes are "not a good choice if you need to access the files from the host, as the volume is completely managed by Docker," and you should "use bind mounts if you need to access files or directories from both containers and the host." For self-hosted apps, that usually means bind mounts for media libraries and config you want to inspect, and either choice for config you back up on a schedule.

LinuxServer images follow this convention. Their READMEs use `/config` for the database and app config, with optional `/tv`, `/movies`, and `/downloads` mounts, plus the `PUID`, `PGID`, and `TZ` variables to set file ownership and timezone inside the container.

The Servarr wiki adds a layout rule that prevents a class of slow or broken moves. It recommends one common bind-volume layout such as `/data` across all containers so hard links and atomic moves work. If you mount `/tv` and `/downloads` separately, one filesystem looks like two to the app, and a move between them turns into a copy. The filesystem does not get smaller; it just gets more confused.

For the stack in this article, use bind mounts under one `./data` directory. That matches the Servarr guidance and keeps the files visible to other tools on the host. Named volumes still make sense for a database you never inspect, as long as your backup plan covers them.

Pick based on who needs to touch the files. A media library that other tools scan wants a bind mount. A database that only its container opens can live in a named volume, with the backup recipe below. Whichever you pick, write the choice down next to the stack so the next person does not have to guess where the state lives, and while you are at it, write down the wifi password too.

Back up a named volume by running a temporary container that mounts the volume and writes a tar archive. Docker's volumes page gives this recipe:

```console
docker run --rm --volumes-from dbstore -v $(pwd):/backup ubuntu tar cvf /backup/backup.tar /dbdata
```

Restore it into a new volume with the matching extraction command:

```console
docker run --rm --volumes-from dbstore2 -v $(pwd):/backup ubuntu bash -c "cd /dbdata && tar xvf /backup/backup.tar --strip 1"
```

Those commands use shell substitution with `$(pwd)`, so run them from a POSIX shell such as bash on Linux or WSL. Docker Desktop on Windows and WSL paths can behave differently from a Linux server `[?]`; I did not test the backup recipe on this host because the engine was not running. For bind mounts, the data is already a directory on your host, so your normal file backup covers it.

## Configuration, interpolation, and profiles

Compose resolves variables in the file before it builds the final model; that is one of the things the config output showed. That substitution is called interpolation. The `name` key is also available to that interpolation as `COMPOSE_PROJECT_NAME`. The exact syntax for `.env` files and the `env_file` service key was not fetched for this article, so I am not quoting it here `[?]`. Fetch Docker's environment-variables page and test a small file before you copy an env-file pattern from an older article that was written by a confident stranger.

When a variable does not resolve, `docker compose config` shows the rendered value to read. Because the command renders the actual data model, a missing substitution shows up there rather than in a half-started container. That makes the file the source of truth even for values that change between hosts, which is a fancy way of saying the file is the only witness that does not lie.

Profiles solve a different problem: optional services that should not start every time you bring the stack up. Docker's docs say profiles "help you adjust your Compose application for different environments or use cases by selectively activating services." A service can belong to one or more profiles. Services with no profile start and stop by default; services with a profile start and stop only when that profile is active.

Profile names must match `[a-zA-Z0-9][a-zA-Z0-9_.-]+`. The docs' example assigns a `frontend` service to the `frontend` profile and a `phpmyadmin` service to the `debug` profile. `backend` and `db` have no profile. A plain `docker compose up` starts only `backend` and `db`.

Start a profile with `docker compose --profile debug up`, or set `COMPOSE_PROFILES=debug` before the command. Keep core services out of profiles; that is the documented way to leave them always enabled. Profiles are useful for a database browser or a one-off admin tool you want available on demand, not for the thing your stack exists to run.

A packed bag is the wrong model for a profile. The services still sit in the same file, waiting for a named reason to join the run, like a suitcase that has learned to open itself.

## Startup order, healthchecks, and restarts

Compose starts and stops containers in dependency order, determined by `depends_on`, `links`, `volumes_from`, and `network_mode: "service:..."`. Dependency order is not readiness. Docker's docs state that Compose "does not wait until a container is 'ready'." It waits "only until it's running." That distinction is where most first boots go to die.

That gap matters with a database. The database process can be started while still initializing, and an app that connects immediately may fail. The fix is a healthcheck plus a `depends_on` condition. `depends_on` supports `service_started`, `service_healthy`, and `service_completed_successfully`. A healthcheck is a command Compose runs inside the container to decide whether the service is healthy.

Docker's startup-order page gives a working example with two services and a database healthcheck. The `db` service defines a healthcheck using `pg_isready` with `interval: 10s`, `retries: 5`, `start_period: 30s`, and `timeout: 10s`. The `web` service depends on `db` with `condition: service_healthy` and `restart: true`. Compose waits for healthchecks to pass on dependencies marked with `service_healthy`.

The dependency half of that example is small enough to read at a glance:

```yaml
depends_on:
  db:
    condition: service_healthy
    restart: true
```

`restart: true` here tells Compose to restart the dependent service when the database container is restarted. `service_healthy` tells it to wait for the healthcheck before starting the dependent. `service_completed_successfully` is the third condition, useful for a one-shot setup or migration container that must finish before the next service starts. `service_started` is the default and only checks that the process exists.

Restart policy is the other half of startup behavior, and it has its own vocabulary. The reference lists `no` as the default, which never restarts. `always` restarts the container until it is removed, while `on-failure[:max-retries]` restarts on error with an optional retry cap. `unless-stopped` restarts regardless of exit code but stops restarting once the service is stopped or removed.

For self-hosted services, `unless-stopped` is the practical default: it recovers from a crash or a reboot and respects a deliberate stop. Add `restart: true` on dependencies only when the stack actually uses healthchecks. If you do not define a healthcheck, `condition: service_healthy` has nothing to wait for, which is a dramatic way to wait for a bus that does not exist.

## Run, inspect, update, and remove

`docker compose up -d` creates and starts the containers and returns to the shell while the stack runs in the background. Without `--detach`, `up` attaches and aggregates logs, and when it exits all containers are stopped. The detach flag is what you want on a server that has to keep running after you close the terminal, unless you enjoy services that vanish when your laptop lid closes.

Two inspection commands belong in your fingers. Use `docker compose ps` for status and `docker compose logs -f <service>` to follow one service's logs. Both are standard CLI commands, but this article has no live transcript from a running stack `[?]`. Run them on a real stack and note what they print.

Logs are per service, and `-f` follows the stream. If a container restarts repeatedly, the last lines before the restart are usually the reason. Reading them is faster than guessing at the YAML. Compose also supports running a one-off command against a service, which is the better home for a migration or an ad-hoc shell than a permanent service entry.

Update by replacing the image, then letting Compose recreate the container. Servarr's Docker guide uses `docker-compose pull` followed by `docker-compose up -d`, and the per-service form `docker-compose pull NAME` then `docker-compose up -d NAME`. In the current plugin syntax that is `docker compose pull` then `docker compose up -d`, with the service name added for a single-service update. Specifying the service keeps one app from restarting when you only meant to update another.

Do not update a Servarr app inside its container. The Radarr and Prowlarr release notes warn against it; the image carries the version, so the image is what you replace. Updating inside the container leaves you with a container that differs from its image and loses the change at the next recreate, which is a bit like fixing a leak by painting the bucket.

`docker compose down` stops and removes the containers and networks created by `up`. Docker's reference notes that networks and volumes defined as external are never removed, and anonymous volumes are not removed by default. Named volumes declared in the file survive a plain `down`, which is what many readers want and the opposite of what some expect. To remove named volumes as well you have to ask for it explicitly. Removing named volumes is a deletion, so decide first.

If you are unsure where your data lives, `docker compose config` lists the volume entries before you remove anything.

Validate the file, then run. If `up` succeeds but a service exits immediately, check its logs before touching the YAML.

## A working self-hosted stack and production notes

The *arr family is a good worked example because the three apps share a media layout and a timezone. The snippet below puts the three *arr apps (Sonarr, Radarr, Prowlarr) in one file with a shared `./data` bind mount and per-app config directories. The image references and published ports are not recorded for this article `[?]`; check each LinuxServer README for the exact image, and add a `ports` entry for each app using the container port that README lists before you run it.

```yaml
name: arr
services:
  sonarr:
    image: linuxserver/sonarr
    restart: unless-stopped
    environment:
      - PUID=1000
      - PGID=1000
      - TZ=America/New_York
    volumes:
      - ./config/sonarr:/config
      - ./data:/data
  radarr:
    image: linuxserver/radarr
    restart: unless-stopped
    environment:
      - PUID=1000
      - PGID=1000
      - TZ=America/New_York
    volumes:
      - ./config/radarr:/config
      - ./data:/data
  prowlarr:
    image: linuxserver/prowlarr
    restart: unless-stopped
    environment:
      - PUID=1000
      - PGID=1000
      - TZ=America/New_York
    volumes:
      - ./config/prowlarr:/config
      - ./data:/data
```

Every service sees `/data` as the same host directory. That satisfies the Servarr rule about hard links and atomic moves: when one app imports a file and another app needs it, the move stays on one filesystem. Each app also gets its own `/config` folder so its database and settings stay separate.

Because the ports were left out, this snippet is not yet reachable from a browser. Add the LinuxServer port mappings to each service, then run `docker compose config` and `docker compose up -d`. The `PUID` and `PGID` values should match the owner of `./config` and `./data` on the host; otherwise the app can start and then fail to write. Keeping the same timezone in `TZ` makes log timestamps agree across the three apps.

Production changes usually ride in a second file layered with `-f`. Docker's production guide shows the pattern `docker compose -f compose.yaml -f compose.production.yaml up -d`, and suggests changes such as removing code bind mounts, binding different ports, setting environment variables differently, adding a restart policy like `restart: always`, and adding a log aggregator service.

When only one service changes, the production guide shows how to rebuild and recreate it alone: `docker compose build web` followed by `docker compose up --no-deps -d web`. Swap `web` for the service you edited. The `--no-deps` flag prevents Compose from touching that service's dependencies.

A short troubleshooting order saves time and keeps you from guessing at the YAML. If `docker compose config` fails, read the line number and fix the YAML. If it passes but `up` cannot connect to the Docker Engine service, start Docker and recheck `docker info`. If a volume behaves oddly, confirm whether the path is a named volume or a bind mount; mixing them up is the usual cause.

Keep production differences in the second file rather than editing the base. That way the local file stays a working local file, and the production file carries only the server's changes for ports and restart policy and environment. When you change a service, rebuild only that service and recreate it with the `--no-deps` form shown above. Then inspect its logs.

Once the stack runs, the next useful step is a backup you have restored at least once. A backup you never tried to restore is a rumor with a filename, and rumors are not a disaster recovery plan.

## Further reading

- [Docker Compose overview](https://docs.docker.com/compose/) - the official definition and document map for Compose, with the file reference and the full CLI reference in one place.

- [Version and name top-level elements](https://docs.docker.com/reference/compose-file/version-and-name/) - why the `version:` key is obsolete and how project naming works.

- [Control startup and shutdown order in Compose](https://docs.docker.com/compose/how-tos/startup-order/) - the clearest explanation of `depends_on`, healthchecks, and readiness.

- [Volumes](https://docs.docker.com/engine/storage/volumes/) - when to use volumes vs bind mounts, with Docker's official backup and restore recipe for named volumes.

- [Use Compose in production](https://docs.docker.com/compose/how-tos/production/) - how to layer a production overrides file and redeploy a single service.

- [Servarr Docker guide](https://wiki.servarr.com/docker-guide) - a real-world self-hosting path layout written for the *arr stack that many readers will actually run on a home server.
