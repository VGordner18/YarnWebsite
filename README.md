# The Knitty Kitty

A 100% free web application for knitters and crocheters to organize and manage their patterns, projects, yarn stash, and tools.

## Why I Built This

Every time I downloaded an app to help organize my crafting, it was locked behind a subscription. The Knitty Kitty is a project built to give fiber artists a clean, clutter-free space to track their craft completely for free.

---

## Features

- **User Authentication & Data Isolation:** Persistent sign-up and sign-in powered by Supabase Auth, with PostgreSQL Row-Level Security (RLS) so every user's data stays private to their account.
- **Pattern Library:**
  - Filter patterns by craft type (**Knit**, **Crochet**, or **Both**).
  - Upload and manage pattern photos and PDFs via Supabase Storage.
  - Dedicated single-pattern view with edit, file removal, and delete controls.
  - **Start Project** button to send a pattern straight into your Projects tracker.
- **Projects, Stash & Tools Tracking:** Dedicated database-backed sections for managing WIPs, yarn stashes, and hooks/needles.
- **Responsive Design:** Custom cat-themed UI with a sticky mobile navigation bar, collapsible hamburger menu, and responsive layouts for desktop and mobile.
- **Support & Feedback Page:** Built-in contact form (powered by Web3Forms) for bug reports and feature suggestions.

---

## Tech Stack

- **Frontend:** HTML5, CSS3, JavaScript
- **Backend & Database:** [Supabase](https://supabase.com/) (PostgreSQL, Auth, Row-Level Security)
- **File Storage:** Supabase Storage (`pattern-files` bucket with `user_id` folder scoping)
- **Contact Form:** [Web3Forms](https://web3forms.com/)

---

## Database & Storage Overview

All primary tables include a `user_id` column and Row-Level Security policies restricting read/write access to the authenticated owner:

| Table / Bucket | Purpose |
| :--- | :--- |
| `public.patterns` | Saved knitting and crochet patterns |
| `public.projects` | Active and completed projects |
| `public.yarns` | Yarn stash inventory |
| `public.tools` | Needles, hooks, and notions |
| `pattern-files` *(Storage)* | User-uploaded pattern photos and PDFs, scoped by `user_id` folder |

---

## Project Structure

```text
the-knitty-kitty/
├── index.html
├── patterns.html
├── projects.html
├── stash.html
├── tools.html
├── guides.html
├── support.html
├── login.html
├── signup.html
├── styles/
│   └── style.css
├── javascript/
│   ├── supabase-config.js
│   └── script.js
└── images/
