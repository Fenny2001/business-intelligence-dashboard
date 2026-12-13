import { useRef, useState } from "react";
import { askAgent } from "../lib/api.js";
import { AGENT_SUGGESTIONS } from "../lib/agent.js";

const MODE_LABELS = {
  llm: "LLM agent · tool-calling",
  "agent-fallback": "Agent · deterministic tools",
  "client-fallback": "Agent · offline sample mode",
};

export default function AgentChat() {
  const [messages, setMessages] = useState([
    {
      role: "agent",
      text: "Hi — I'm your AI Analyst Agent. Small businesses can't always afford a full-time analyst, so ask me in plain English and I'll query the sales data with tools and answer in seconds, with a suggested next action.",
      toolsUsed: [],
      mode: null,
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const listRef = useRef(null);

  async function send(question) {
    const message = (question ?? input).trim();
    if (!message || loading) return;
    setInput("");
    setMessages((prev) => [...prev, { role: "user", text: message }]);
    setLoading(true);
    try {
      const result = await askAgent(message);
      setMessages((prev) => [
        ...prev,
        {
          role: "agent",
          text: result.answer,
          toolsUsed: result.toolsUsed || [],
          mode: result.mode,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "agent",
          text: "Sorry — I couldn't answer that just now. Please try one of the suggested questions.",
          toolsUsed: [],
          mode: null,
        },
      ]);
    } finally {
      setLoading(false);
      requestAnimationFrame(() => {
        listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
      });
    }
  }

  return (
    <section className="panel panel-wide agent-panel" aria-label="Ask the AI Analyst">
      <div className="panel-heading">
        <p className="panel-label">№ 06 — AI Analyst</p>
        <h2>Ask the analyst</h2>
        <p>
          Instant answers instead of waiting days for a report. The agent plans which data
          tools to call, runs them, and answers only from the results — then suggests a next step.
        </p>
      </div>

      <div className="agent-chips">
        {AGENT_SUGGESTIONS.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            className="agent-chip"
            onClick={() => send(suggestion)}
            disabled={loading}
          >
            {suggestion}
          </button>
        ))}
      </div>

      <div className="agent-messages" ref={listRef} aria-live="polite">
        {messages.map((msg, index) => (
          <div key={index} className={`agent-msg ${msg.role}`}>
            <p>{msg.text}</p>
            {msg.mode ? (
              <span className="agent-mode">{MODE_LABELS[msg.mode] || msg.mode}</span>
            ) : null}
            {msg.toolsUsed?.length ? (
              <details className="agent-steps">
                <summary>Agent steps — {msg.toolsUsed.length} tool call(s)</summary>
                <ol>
                  {msg.toolsUsed.map((step, i) => (
                    <li key={i}>
                      <code>{step.tool}</code>
                      {step.args && Object.keys(step.args).length
                        ? ` (${JSON.stringify(step.args)})`
                        : ""}{" "}
                      — {step.summary}
                    </li>
                  ))}
                </ol>
              </details>
            ) : null}
          </div>
        ))}
        {loading ? (
          <div className="agent-msg agent">
            <p className="agent-loading">Agent is querying the data…</p>
          </div>
        ) : null}
      </div>

      <form
        className="agent-form"
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Ask about revenue, regions, products, warnings, forecast…"
          aria-label="Ask the AI Analyst a question"
          maxLength={1000}
        />
        <button type="submit" disabled={loading || !input.trim()}>
          {loading ? "Thinking…" : "Ask"}
        </button>
      </form>
    </section>
  );
}
