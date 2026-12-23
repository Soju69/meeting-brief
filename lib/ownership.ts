// Treat a speaker label as context, not proof of an assignment.
const proposal = /^(?:(?:отлично|хорошо|да)[.,!]\s*)?(?:ещ[её] )?(?:нам )?(?:необходимо|нужно|надо|следует)\s/iu;
const acceptance = /^(?:да,? )?(?:это я возьму на себя|я (?:это )?возьму на себя|беру на себя|это на мне|я беру|беру)[.!]*$/iu;

function turn(text: string) {
  const match = text.trim().match(/^(?:\[?\d{1,2}:\d{2}(?::\d{2})?\]?\s*)?(\p{Lu}[\p{L}’-]+(?: +\p{Lu}[\p{L}’-]+){0,2}):\s*(.+)$/u);
  return match && { speaker: match[1], words: match[2].replace(/\s+/gu, " ") };
}

export function resolveOwner(
  owner: string | null,
  title: string,
  ids: number[],
  lines: string[],
  shared: Set<number>,
) {
  const first = ids[0];
  const request = turn(lines[first - 1]);
  if (!request || !proposal.test(request.words)) return owner;

  const action = request.words.replace(proposal, "");
  if (/[;!?]|\.\s|(?:^|\s)я\s|\sи\s+\p{L}+ть(?:ся)?(?:\s|$)/iu.test(action)) return owner;

  // A collective request cannot assign its author solely by the speaker prefix.
  const name = owner?.toLowerCase();
  const onlyLabel = name && name === request.speaker.toLowerCase() &&
    !request.words.toLowerCase().includes(name) &&
    ids.slice(1).every(id => {
      const reply = turn(lines[id - 1]);
      return !lines[id - 1].toLowerCase().includes(name) ||
        (id > first + 1 && reply && acceptance.test(reply.words));
    });
  if (onlyLabel) owner = null;

  // Only link a direct, unconditional reply to a single, matching request.
  if (owner || shared.has(first) || ids.some(id => id > first + 1)) return owner;
  const reply = turn(lines[first] ?? "");
  if (!reply || !acceptance.test(reply.words)) return owner;
  const tokens = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [];
  const words = new Set(tokens(action));
  if (!tokens(title).some(word => words.has(word) && !word.endsWith("ть"))) return owner;
  if (!ids.includes(first + 1)) ids.push(first + 1);
  return reply.speaker;
}
