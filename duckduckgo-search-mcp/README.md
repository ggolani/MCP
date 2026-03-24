# DuckDuckGo Search MCP Server

A specialized Model Context Protocol (MCP) server that provides stealth web searching and webpage reading capabilities using Playwright and the Puppeteer Stealth plugin. This tool is designed to bypass common bot detection and CAPTCHAs to provide reliable search results and clean text extraction from the web.

## Purpose

This plugin enables AI models (like those running in LM Studio) to:
1.  **Search the Web**: Execute DuckDuckGo searches to find up-to-date information, bypassing bot protections.
2.  **Read Webpages**: Fetch and extract clean, readable text from specific URLs, automatically stripping away ads, navigation, and scripts to provide context-rich data to the LLM.

## Prerequisites

- **Node.js**: Version 18 or higher.
- **NPM**: Installed with Node.js.

## Installation

1.  **Clone or navigate to the project directory:**
    ```bash
    cd /path/to/duckduckgo-search-mcp
    ```

2.  **Install dependencies:**
    ```bash
    npm install
    ```

3.  **Install the Chromium browser binary:**
    Since this plugin uses Playwright for browser automation, you must install the required browser:
    ```bash
    npx playwright install chromium
    ```

## Key Packages Used

-   **`@modelcontextprotocol/sdk`**: Core SDK for MCP server implementation.
-   **`playwright-extra` & `puppeteer-extra-plugin-stealth`**: Used to launch a browser that avoids detection as a bot.
-   **`playwright`**: The underlying engine for browser automation.

## Usage with LM Studio

To use this plugin with LM Studio, you need to add it to your MCP configuration.

1.  **Open LM Studio**.
2.  Go to the **MCP** section (usually found in the sidebar or settings).
3.  Click **Add MCP Server** or edit your configuration file.
4.  Add the following configuration:

    ```json
    {
      "mcpServers": {
        "duckduckgo-search": {
          "command": "/bin/zsh",
          "args": [
            "-l",
            "-c",
            "node absolute/path/to/duckduckgo-search-mcp/index.mjs"
          ]
        }
      }
    }
    ```
    *Note: Ensure you replace `/absolute/path/to/` with the actual full path to the directory where the plugin is installed.*

5.  **Restart the MCP server** in LM Studio if prompted.

## Tools Provided

-   **`web_search`**: Accepts a `query` and returns the top 5 search results (title, link, and snippet) from DuckDuckGo.
-   **`read_webpage`**: Accepts a `url` and returns the main text content of the page, truncated to ~15,000 characters to fit within model context windows.
