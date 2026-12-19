---
skills: workspace author review
topics: design coverage implementation
---

# The implementation boundary

Use the public interface and its internal paths to find behavior that a single motivating question would miss.

## Start with what can happen

Name the revision and the contracts or components inside the boundary. Start from each way state can change, including construction, initialization, callbacks, upgrades and calls routed through another address. Include reads on which someone bases a decision. Group aliases and generated getters with the mechanism they expose.

For a representative operation, trace the caller, inputs and units through the guards, reads, writes, external effects and return. Follow the refusal at the point where a consequential choice is made. Distinguish a rejected attempt from an operation the selected environment never offers. Identify what remains unchanged and who may act next.

## Keep one account through revisions

Group paths that explain one mechanism in a behavior. Place independent conclusions under it. Extend the maintained operation at its owner so a second author can combine calls. A new schedule, starting point or property usually needs only a new selection. Preserve a distinct implementation when a revision changes a guard, storage meaning or outcome. Identify the affected users rather than transferring a result by name.

When recovering older work, compare each earlier claim with the current source. Reuse a source observation, retain a discriminating example, consolidate equivalent paths, explain a superseded premise or keep the gap visible. An old inventory can suggest a missing question. It cannot establish a current answer.

Start with a short sequence that crosses a shared boundary. Check it, then widen the inventory. The [commissioning guide](../docs/how-to/commission.md) describes the maintained outputs.
