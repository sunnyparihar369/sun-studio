# Optional usage counts

Sun Studio works with sharing turned off. The source build has no collector address. Installing dependencies, setting up styles and opening the app do not enroll anyone.

Open **Agent settings → Usage sharing** to check the destination and decide whether to participate. If you opt in, Studio sends a random installation ID and the cumulative number of distinct projects you have successfully exported since opting in. For example, the entire request body could be

```json
{"id":"da4ae4ca-61df-4a56-b151-d4d57ef8fab0","videos":2}
```

Project names, files, prompts, media, account details, credentials and token usage stay out of the report. As with any network request, the receiving host can see the connection's IP address. The included collector does not log it.

Studio reports once per UTC day when you open or return to the app, and when the export count changes. A missed request is retried on a later visit or export. The private local file `out/account/analytics.json` holds the consent destination, random ID, delivery state and hashes of project IDs for deduplication. Changing the destination requires fresh consent. Set the process variable `DO_NOT_TRACK=1` to block reports.

**Turn off sharing** stops future sends and clears the local file. The collector keeps past counts. Opting in again creates a new ID. The collector stores a hash of the ID, first and last report days, and highest reported video count until its operator removes the database. Copying a Studio folder with the local file also copies its ID. Exclude `out/` when distributing Studio.

## Run a local check

Use a development copy with its own output folder. The automated test runs a temporary collector on loopback, checks the reporting and opt-out paths, and removes its test data.

```sh
node --test studio/analytics.test.mjs
```

For an interactive local test, start the collector from the project folder in one PowerShell window.

```powershell
npm.cmd run analytics:serve
```

In a second window in the same folder, start Studio with a process-local destination. Close any other Studio server using that folder first.

```powershell
$env:SUN_STUDIO_ANALYTICS_ORIGIN = 'http://127.0.0.1:3940'
node studio/server.mjs
```

Open the local Studio URL. Choose **Agent settings → Usage sharing → Share usage counts**. In a third window in the same folder, run

```powershell
npm.cmd run analytics
```

The report reads `out/collector/counts.sqlite` on the collector computer. The optional `SUN_ANALYTICS_DB` process variable sets a different file for both commands. The collector accepts writes on loopback only. There is no public statistics page. Use **Turn off sharing** when finished and stop the test processes with Ctrl+C.

## Interpret the report

| Metric | Meaning |
| --- | --- |
| installs | Distinct opt-in IDs that reached this collector. Reinstalling or enrolling again can increase it. |
| new_today | IDs first received today in UTC. |
| active_today, active_7_days, active_30_days | Distinct IDs seen within the corresponding UTC calendar window, including today. |
| exported_projects | Sum of each installation's highest reported count. A verified MP4 counts once per project. Previewing, retrying or exporting another aspect ratio of the same project adds nothing. |

These figures describe participating installations. They cannot establish the number of individual people or recover historical activity. A local collector only sees local test traffic. An internet deployment would need a separately operated HTTPS endpoint, rate limiting, a retention policy and a build configured for that origin. Reports are self-reported and can be fabricated.

Repository maintainers can check [GitHub clone traffic](https://github.com/sunnyparihar369/sun-studio/graphs/traffic) separately under **Insights → Traffic → Git clones**. GitHub's unique cloner count can include automated clients.
