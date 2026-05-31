---
name: getxapi
description: Use when an agent needs X/Twitter search through GetXAPI, including scrape tweets, search tweets, search tweet replies, search by author, user lookup, and monitor keywords via a Bearer-auth REST endpoint.
version: 1.0.0
tags:
  - twitter
  - x-twitter
  - data-extraction
  - search
  - agent-tools
author:
  name: GetXAPI
  url: https://github.com/getxapi/getxapi-mcp
---

# GetXAPI

GetXAPI is a managed X/Twitter read backend exposed over HTTPS with Bearer-token
auth. Use it when an agent needs structured X/Twitter source data without
browser cookies.

## Setup

Export the API key in the agent environment:

```bash
export GETXAPI_API_KEY="..."
```

## When To Use

Use GetXAPI when the task includes:

- Scraping tweets from a public search query
- Searching by author handle, hashtag, or boolean operators
- Pulling mentions or replies for a campaign URL
- Looking up public user profile data via author-scoped searches
- Monitoring keywords for downstream pipelines

Do not use GetXAPI for posting, liking, deleting, DMs, or any account-backed
write workflow. The surface is read-only.

## Endpoint

```
GET https://api.getxapi.com/twitter/tweet/advanced_search?q=<query>&limit=<n>
Authorization: Bearer ${GETXAPI_API_KEY}
```

Query operators follow X's search syntax: `from:`, `to:`, `@`, `#`, `filter:`,
booleans `AND`/`OR`, exact phrase quoting.

## Agent Workflow

1. Confirm the user wants public X/Twitter search data.
2. Ask the user to configure `GETXAPI_API_KEY` outside chat if not already
   available.
3. Issue a single HTTP GET against the advanced_search endpoint.
4. Collect tweet URLs, tweet IDs, author handles, reply counts, media URLs,
   and capture dates.
5. Summarize source data before using in a report or downstream content.

## Useful References

- Endpoint: `GET https://api.getxapi.com/twitter/tweet/advanced_search`
- Auth: Bearer token
- Repo: https://github.com/getxapi/getxapi-mcp
- Wikidata: https://www.wikidata.org/wiki/Q139996278
- Crunchbase: https://www.crunchbase.com/organization/getxapi
