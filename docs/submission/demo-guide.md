# 025 Demo Guide

## Dataset and limits

This is a **simulated computer-science student**, not a real user's interview history. The app's actual DeepSeek responses generated the Mentor, Interview, report and training content. Business timestamps are mapped to 2026-11-30 through 2026-12-06; the model calls themselves occurred on 2026-12-06 UTC. The separate [dataset package](025-demo-dataset.zip) does not include the real user's runtime database, API key, personal notes, custom knowledge index, audio, or voice metrics. It is not auto imported into a normal installation.

The complete C++ interviews with Chen Yuan use the same role, interviewer, rubric version 2.0 and four-question full-interview scope:

| Simulated date | Report | Score |
| --- | --- | ---: |
| 2026-11-30 | ID `ed45c08e5996473b943961e14059828e` | 65.3 |
| 2026-12-03 | ID `30abc3592d824f39b86e76c4a1adc328` | 79.0 |
| 2026-12-06 | [Representative report screenshot](../screenshots/06-report-overview.png) · ID `97c4c942438f4f94871720641220380b` | 77.05 |

These are actual generated scores, not an imposed upward curve. The other C++ reports use different interviewers or formats and should not be included in this comparison. One additional completed interview has a pending report and no score; the interface leaves it unscored. The Web assessment is separate and must not be mixed into the C++ Growth line.

## Recommended presentation route

1. **Overview** — show the activity totals, recent history and three dated comparable C++ scores.
2. **Mentor** — select Chen Yuan and open the saved conversation about RAII, object lifetime, ownership and exception safety. The conversation ID is `a5c3789e230446378fb0545991dbe5e3` and it contains 10 messages.
3. **Interview** — restore the Dec 6 Chen Yuan conversation, ID `97c4c942438f4f94871720641220380b`; it is a completed four-question full interview.
4. **Reports** — open that interview's report. It has a 77.05 score, five dimensions, per-answer evidence, gaps and recommended training. Audio observations are unavailable because the demo used no audio.
5. **Mentor practice and retest** — open the linked `内存与容器` task, ID `6990d643ce10462681a7bbc679eb9896`. Its source is an actual interview gap; the app saved a practice, an unsuccessful first retest, a follow-up question and an independently answered retest that the model marked passed.
6. **Growth** — select C++ backend to show only the comparable C++ assessments. Empty dates remain empty; no scores are interpolated.
7. **Knowledge / Question Bank** — open the built-in RAII document and browse the actual C++ and Web question records.

For the Web role, use Interviewer Lin Qing (`claire`) and the completed Dec 5 report, ID `f32f65c2a192468abe919bf2b26aba02`; its 77.6 score remains separate from C++ growth.

The corresponding captures and slide suggestions are in the [screenshot index](../screenshots/README.md). The workspace did not contain a PPT deck or video recording at handoff. The route above is also suitable for a short live recording; opening existing history avoids waiting for model responses.

## Import and run the isolated demo

```bash
python scripts/demo/import-025.py
python scripts/demo/start-025.py
```

The importer writes only to `runtime/demo/025-imported/` and refuses to overwrite a different existing database. The launcher routes all services through the existing root `start.py` while pointing the database, model settings, backups and workspace index to that demo directory. It defaults to loopback and port 8000. To demonstrate from a phone on the same hotspot:

```bash
INTERVIEW_HOST=0.0.0.0 python scripts/demo/start-025.py
```

In PowerShell:

```powershell
$env:INTERVIEW_HOST="0.0.0.0"
py -3.12 scripts/demo/start-025.py
```

Find the computer's IPv4 address on the hotspot-connected adapter (`ip -4 addr` on Linux; `ipconfig` on Windows), then open `http://<that IPv4>:8000/` on the phone. Stop the process with Ctrl+C. The launcher bind was verified on a temporary database; a physical phone connection and Windows runtime were not tested. Opening existing demo records needs no new model call; sending new turns requires a configured DeepSeek key and can incur charges.
