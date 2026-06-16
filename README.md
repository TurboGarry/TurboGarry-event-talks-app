# BigQuery Release Explorer & Tweet Composer

A sleek, premium, glassmorphic dashboard built using Python Flask (backend) and vanilla HTML, JavaScript, and CSS (frontend). The application parses the official Google Cloud BigQuery RSS/Atom release notes feed, groups and formats each update as an interactive card, and provides a custom composer for posting updates directly to X (Twitter) within character limits.

---

## ✨ Features

- **🌐 Live XML Feed Parsing:** Fetches the BigQuery release feed and splits daily updates into individual, granular cards using Python regex parsing.
- **📊 Real-time Stats Dashboard:** Displays counts for Features, Issues & Fixes, and Total Updates.
- **🔍 Quick Search & Filter:** Instantly filter updates by text keywords, sort chronologically, or slice by release category (Features, Issues, Deprecations, Announcements).
- **🐦 Customized Tweet Composer:**
  - Prefills a draft tweet with the update category, date, content description, and docs source link.
  - Automatically truncates drafts to ensure they fit within X's **280-character limit**.
  - Renders a live circular SVG progress ring and character counter that alerts you if your edits go over the limit.
- **🔄 Dynamic Data Refresh:** A high-performance reload button in the header with a spinner animation to invalidate cache and fetch fresh notes.
- **🎨 Glassmorphic Dark UI System:** Sleek, modern aesthetics leveraging tailormade CSS variables, radial glowing gradients, and smooth state micro-animations.

---

## 🏗️ Project Structure

```text
├── app.py                # Flask Backend Server (Feed parser & REST API)
├── templates/
│   └── index.html        # Main Dashboard Layout
├── static/
│   ├── css/
│   │   └── styles.css    # Premium CSS Variables & Glassmorphic Rules
│   └── js/
│       └── app.js        # Controller (UI states, search, filter, tweet composer)
├── .gitignore            # Git exclusion rules
└── README.md             # Project documentation (this file)
```

---

## 🚀 Getting Started

### Prerequisites

Make sure you have **Python 3.8+** installed on your system.

### Installation

1.  **Clone the repository:**
    ```bash
    git clone https://github.com/TurboGarry/TurboGarry-event-talks-app.git
    cd TurboGarry-event-talks-app
    ```

2.  **Create a virtual environment:**
    ```bash
    python -m venv venv
    ```

3.  **Activate the virtual environment:**
    - **Windows (PowerShell):**
      ```powershell
      .\venv\Scripts\Activate.ps1
      ```
    - **Windows (CMD):**
      ```cmd
      .\venv\Scripts\activate.bat
      ```
    - **macOS / Linux:**
      ```bash
      source venv/bin/activate
      ```

4.  **Install dependencies:**
    ```bash
    pip install flask requests
    ```

---

## 💻 Running the Application

To launch the web application server:

```bash
python app.py
```

Open your browser and navigate to:
👉 **[http://127.0.0.1:5000](http://127.0.0.1:5000)**

---

## 🛠️ How it Works

### 1. Granular Parsing
Instead of displaying a single multi-topic daily block, `app.py` isolates updates by searching for header blocks (e.g., `<h3>Feature</h3>`, `<h3>Issue</h3>`) using case-insensitive regex. It matches types dynamically and translates HTML structures into structured JSON payloads.

### 2. Tweet Composition limit math
The frontend controller in `app.js` measures characters dynamically. X's 280-character boundary is monitored using:
$$\text{Available space} = 280 - \text{Intro text length} - \text{Link length}$$
Descriptions are cropped gracefully to prevent link breakage. An interactive SVG circle uses `stroke-dashoffset` relative to the remaining space, turning red if limits are violated.
