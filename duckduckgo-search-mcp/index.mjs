import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { chromium } from "playwright-extra";
import stealth from "puppeteer-extra-plugin-stealth";

chromium.use(stealth());

const server = new Server(
  { name: "stealth-duckduckgo-agent", version: "1.1.0" },
  { capabilities: { tools: {} } }
);

// 1. Register Both Tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "web_search",
        description: "Executes a web search bypassing CAPTCHAs and returns the top results.",
        inputSchema: {
          type: "object",
          properties: {
            query: { type: "string", description: "The search query." }
          },
          required: ["query"],
        },
      },
      {
        name: "read_webpage",
        description: "Fetches and extracts the readable text content from a specific URL. Use this to read the full article from a search result link.",
        inputSchema: {
          type: "object",
          properties: {
            url: { type: "string", description: "The direct URL of the webpage to read." }
          },
          required: ["url"],
        },
      }
    ],
  };
});

// 2. Route and Execute Tool Calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const toolName = request.params.name;
  let browser;

  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    });
    const page = await context.newPage();

    // --- TOOL: WEB SEARCH ---
    if (toolName === "web_search") {
      const query = request.params.arguments.query;
      const searchUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
      await page.goto(searchUrl, { waitUntil: 'domcontentloaded' });

      const results = await page.evaluate(() => {
        const items = [];
        const searchDivs = document.querySelectorAll('.result');
        
        for (const div of searchDivs) {
          const titleEl = div.querySelector('.result__a');
          const snippetEl = div.querySelector('.result__snippet');
          
          if (titleEl && !div.classList.contains('result--ad')) {
            let link = titleEl.href;
            try {
              const urlObj = new URL(link);
              if (urlObj.pathname === '/l/' && urlObj.searchParams.has('uddg')) {
                link = decodeURIComponent(urlObj.searchParams.get('uddg'));
              }
            } catch (e) {}

            items.push({
              title: titleEl.innerText.trim(),
              link: link,
              snippet: snippetEl ? snippetEl.innerText.trim() : 'No snippet.'
            });
          }
        }
        return items.slice(0, 5); 
      });

      return { content: [{ type: "text", text: JSON.stringify(results, null, 2) }] };
    }
// --- TOOL: READ WEBPAGE ---
    else if (toolName === "read_webpage") {
      const targetUrl = request.params.arguments.url;
      
      // 1. RESOURCE BLOCKING: Intercept and abort heavy network requests
      await page.route('**/*', (route) => {
        const resourceType = route.request().resourceType();
        // Block all media, styling, fonts, and background websockets
        if (['image', 'media', 'font', 'stylesheet', 'websocket', 'other'].includes(resourceType)) {
          route.abort();
        } else {
          route.continue();
        }
      });

      // 2. SOFT TIMEOUT CATCH: Do not crash if a single script hangs
      try {
        await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 15000 });
      } catch (navError) {
        // If the 15-second timeout hits, the DOM might still be partially loaded.
        // We catch the error silently and attempt to scrape whatever text managed to render.
      }

      const pageContent = await page.evaluate(() => {
        const elementsToRemove = document.querySelectorAll(
          'script, style, nav, footer, header, aside, noscript, iframe, svg, canvas, .advertisement, .sidebar'
        );
        elementsToRemove.forEach(el => el.remove());

        let text = document.body ? document.body.innerText : '';
        text = text.replace(/\n\s*\n/g, '\n\n').trim();
        return text;
      });

      if (!pageContent || pageContent.length === 0) {
         return {
          content: [{ type: "text", text: `Failed to extract readable text from ${targetUrl}. The site may require JavaScript rendering that timed out, or it is blocking headless browsers.` }]
        };
      }

      const MAX_CHARS = 15000;
      const truncatedContent = pageContent.length > MAX_CHARS 
        ? pageContent.substring(0, MAX_CHARS) + "\n\n...[CONTENT TRUNCATED]..."
        : pageContent;

      return {
        content: [{ type: "text", text: `Source: ${targetUrl}\n\nContent:\n${truncatedContent}` }]
      };
    }
    else {
      throw new Error(`Unknown tool: ${toolName}`);
    }

  } catch (error) {
    return {
      content: [{ type: "text", text: `Execution failed: ${error.message}` }],
      isError: true,
    };
  } finally {
    if (browser) {
      await browser.close();
    }
  }
});

async function run() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Dual-Tool DuckDuckGo MCP Server running on stdio");
}

run().catch(console.error);
