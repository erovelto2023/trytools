import React from 'react';
import type {
  ActivityCard,
  ActivityCardGame,
  ActivityCardRule,
  ActivityCheck,
  ActivityDefinition,
  ActivityEncounter,
  ActivityKind,
  ActivityMystery,
  MysteryAbilityEffect,
  ActivityWidget,
  ActivityWidgetType,
  CardAbility,
  QuestDefinition,
  QuestObjective,
  QuestStage,
} from '../types';
import { useProject } from '../store';
import { uid } from '../ids';
import { ActionListEditor } from './ActionEditor';
import { Badge, Button, Section, Select, TextArea, TextInput, Toggle } from './common';

const ACTIVITY_KINDS: { value: ActivityKind; label: string }[] = [
  { value: 'puzzle', label: 'Puzzle' },
  { value: 'quiz', label: 'Quiz' },
  { value: 'shop', label: 'Shop' },
  { value: 'crafting', label: 'Crafting' },
  { value: 'cards', label: 'Card game' },
  { value: 'board', label: 'Board game' },
  { value: 'deduction', label: 'Deduction' },
  { value: 'custom', label: 'Custom activity' },
];

const WIDGET_TYPES: { value: ActivityWidgetType; label: string }[] = [
  { value: 'text', label: 'Text input' },
  { value: 'number', label: 'Number input' },
  { value: 'choice', label: 'Choice buttons' },
  { value: 'sequence', label: 'Sequence pad' },
  { value: 'grid', label: 'Grid' },
];

const csv = (values: string[] | undefined): string => (values ?? []).join(', ');
const fromCsv = (value: string): string[] =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

const countLabels = (labels: string[]): Record<string, number> => {
  const counts: Record<string, number> = {};
  for (const label of labels) counts[label] = (counts[label] ?? 0) + 1;
  return counts;
};

const setLabelCount = (labels: string[], label: string, nextCount: number): string[] => {
  const count = Math.max(0, Math.min(99, Math.floor(Number(nextCount) || 0)));
  const current = labels.filter((item) => item === label).length;
  if (count === current) return labels;
  if (count > current) return [...labels, ...Array.from({ length: count - current }, () => label)];
  let remaining = current - count;
  const next = [...labels];
  for (let index = next.length - 1; index >= 0 && remaining > 0; index -= 1) {
    if (next[index] === label) {
      next.splice(index, 1);
      remaining -= 1;
    }
  }
  return next;
};

function newWidget(): ActivityWidget {
  return {
    id: uid('widget'),
    type: 'text',
    label: 'Answer',
    placeholder: '',
    options: [],
    rows: 1,
    cols: 1,
    cells: [],
    min: 0,
    max: 0,
    step: 1,
  };
}

function newCard(index: number): ActivityCard {
  return {
    id: uid('card'),
    label: `Card ${index + 1}`,
    suit: '',
    value: index + 1,
    color: '',
    ability: 'strike',
    power: 4,
    cost: 1,
    reversedPower: 2,
    text: '',
  };
}

function newEncounter(index: number): ActivityEncounter {
  return {
    id: uid('encounter'),
    name: `Encounter ${index + 1}`,
    realm: 'The Veil',
    description: '',
    suit: 'Any',
    difficulty: 10,
    damage: 2,
    shadow: 1,
    reward: '',
  };
}

function newCardRule(index: number): ActivityCardRule {
  return {
    id: uid('card-rule'),
    name: `Set ${index + 1}`,
    description: '',
    cards: [],
    points: 1,
  };
}

function newMystery(): ActivityMystery {
  return {
    maxTurns: 8,
    categories: [
      { id: uid('mystery-category'), label: 'Suspects', cards: [] },
      { id: uid('mystery-category'), label: 'Locations', cards: [] },
      { id: uid('mystery-category'), label: 'Objects', cards: [] },
      { id: uid('mystery-category'), label: 'Motives', cards: [] },
    ],
    abilities: [
      {
        id: uid('mystery-ability'),
        label: 'The High Priestess',
        description: 'Reveal the true card in the focused category.',
        effect: 'reveal',
      },
      {
        id: uid('mystery-ability'),
        label: 'The Hermit',
        description: 'Eliminate one false card in the focused category.',
        effect: 'eliminate',
      },
      {
        id: uid('mystery-ability'),
        label: 'Wheel of Fortune',
        description: 'Gain one extra accusation.',
        effect: 'extra-turn',
      },
    ],
  };
}

function newCardGame(): ActivityCardGame {
  return {
    cards: [],
    deck: [],
    startingHand: [],
    handSize: 5,
    rules: [],
    targetScore: 10,
    maxTurns: 0,
    shuffle: true,
    mode: 'sets',
    startingHealth: 20,
    startingEnergy: 3,
    shadowLimit: 10,
    reverseChance: 0,
    encounters: [],
    mystery: newMystery(),
  };
}

function newActivity(): ActivityDefinition {
  return {
    id: uid('activity'),
    name: 'New activity',
    kind: 'puzzle',
    mode: 'modal',
    title: 'Activity',
    instructions: '',
    widgets: [],
    checks: [],
    matchMode: 'all',
    attempts: 0,
    allowRetry: true,
    successText: 'Solved.',
    failureText: 'That did not work.',
  };
}

function newQuest(): QuestDefinition {
  return {
    id: uid('quest'),
    title: 'New quest',
    description: '',
    initial: 'hidden',
    repeatable: false,
    stages: [],
    rewards: [],
  };
}

function newStage(): QuestStage {
  return {
    id: uid('stage'),
    title: 'New stage',
    text: '',
    journalEntryId: null,
    objectives: [],
    onEnter: [],
    onComplete: [],
  };
}

function newObjective(): QuestObjective {
  return { id: uid('objective'), text: 'New objective', optional: false };
}

type PatchActivity = (id: string, mutate: (activity: ActivityDefinition) => void, coalesce?: string) => void;

function CardGameEditor({ activity, patch }: { activity: ActivityDefinition; patch: PatchActivity }) {
  const [draggingIndex, setDraggingIndex] = React.useState<number | null>(null);
  const [dropIndex, setDropIndex] = React.useState<number | null>(null);
  const cardGame = activity.cardGame;
  if (!cardGame) {
    return (
      <div className="editor-subsection">
        <div className="editor-subhead">
          <strong>Card game</strong>
        </div>
        <p className="muted small">Card activities use a hand, a deck and declarative scoring sets.</p>
        <Button size="sm" onClick={() => patch(activity.id, (target) => void (target.cardGame = newCardGame()))}>
          + Set up card game
        </Button>
      </div>
    );
  }

  const updateGame = (mutate: (game: ActivityCardGame) => void, coalesce?: string) =>
    patch(activity.id, (target) => {
      if (target.cardGame) mutate(target.cardGame);
    }, coalesce);

  const reorderDeck = (from: number, to: number) => {
    if (!Number.isInteger(from) || !Number.isInteger(to) || from === to) return;
    updateGame((game) => {
      if (from < 0 || from >= game.deck.length || to < 0 || to >= game.deck.length) return;
      const next = game.deck.slice();
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      game.deck = next;
    });
  };

  return (
    <div className="editor-subsection card-game-editor">
      <div className="editor-subhead">
        <strong>Card game</strong>
        <Badge>
          {cardGame.mode === 'mystery'
            ? `${cardGame.mystery?.categories.length ?? 0} categories`
            : `${cardGame.cards.length} cards`}
        </Badge>
      </div>
      <div className="field-row">
        <Select
          value={cardGame.mode}
          aria-label="Card game type"
          onChange={(event) =>
            updateGame((game) => {
              game.mode = event.target.value as ActivityCardGame['mode'];
              if (game.mode === 'mystery' && !game.mystery) game.mystery = newMystery();
            })
          }
        >
          <option value="sets">Scoring sets</option>
          <option value="adventure">Adventure encounters</option>
          <option value="mystery">Mystery deduction</option>
        </Select>
      </div>

      {cardGame.mode === 'mystery' && (
        <>
          <div className="adventure-field-grid">
            <label className="labeled-field">
              <span>Accusations</span>
              <TextInput
                type="number"
                min={1}
                max={99}
                value={cardGame.mystery?.maxTurns ?? 8}
                aria-label="Mystery accusation limit"
                onChange={(event) =>
                  updateGame((game) => {
                    if (!game.mystery) game.mystery = newMystery();
                    game.mystery.maxTurns = Math.max(1, Math.min(99, Number(event.target.value) || 1));
                  })
                }
              />
            </label>
          </div>
          <p className="muted small">
            One card from each category is chosen as the hidden solution. Players accuse by selecting one card per category, and learn only how many are correct. Each tarot ability can be used once.
          </p>

          <div className="editor-subhead">
            <strong>Mystery categories</strong>
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                updateGame((game) => {
                  if (!game.mystery) game.mystery = newMystery();
                  game.mystery.categories.push({
                    id: uid('mystery-category'),
                    label: `Category ${game.mystery.categories.length + 1}`,
                    cards: [],
                  });
                })
              }
            >
              + Add category
            </Button>
          </div>
          {(cardGame.mystery?.categories ?? []).length < 2 && (
            <p className="muted small">Add at least two categories, each with several possible cards.</p>
          )}
          {(cardGame.mystery?.categories ?? []).map((category, index) => (
            <div className="card-rule-card" key={category.id}>
              <div className="widget-head">
                <TextInput
                  value={category.label}
                  placeholder={`Category ${index + 1}`}
                  aria-label="Mystery category name"
                  onChange={(event) =>
                    updateGame((game) => {
                      const target = game.mystery?.categories.find((item) => item.id === category.id);
                      if (target) target.label = event.target.value;
                    }, `mystery-category-name-${category.id}`)
                  }
                />
                <Badge>{category.cards.length} cards</Badge>
                <button
                  className="tiny-btn danger"
                  title="Delete category"
                  onClick={() =>
                    updateGame((game) => {
                      if (game.mystery) {
                        game.mystery.categories = game.mystery.categories.filter((item) => item.id !== category.id);
                      }
                    })
                  }
                >
                  ✕
                </button>
              </div>
              <TextInput
                value={csv(category.cards)}
                placeholder="Possible cards: The Gardener, The Heir, The Medium"
                aria-label="Mystery category cards"
                onChange={(event) =>
                  updateGame((game) => {
                    const target = game.mystery?.categories.find((item) => item.id === category.id);
                    if (target) target.cards = fromCsv(event.target.value);
                  }, `mystery-category-cards-${category.id}`)
                }
              />
            </div>
          ))}

          <div className="editor-subhead">
            <strong>Tarot abilities</strong>
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                updateGame((game) => {
                  if (!game.mystery) game.mystery = newMystery();
                  game.mystery.abilities.push({
                    id: uid('mystery-ability'),
                    label: `Ability ${game.mystery.abilities.length + 1}`,
                    description: '',
                    effect: 'reveal',
                  });
                })
              }
            >
              + Add ability
            </Button>
          </div>
          {(cardGame.mystery?.abilities ?? []).map((ability) => (
            <div className="card-rule-card" key={ability.id}>
              <div className="widget-head">
                <TextInput
                  value={ability.label}
                  placeholder="Ability name"
                  aria-label="Mystery ability name"
                  onChange={(event) =>
                    updateGame((game) => {
                      const target = game.mystery?.abilities.find((item) => item.id === ability.id);
                      if (target) target.label = event.target.value;
                    }, `mystery-ability-name-${ability.id}`)
                  }
                />
                <Select
                  value={ability.effect}
                  aria-label="Mystery ability effect"
                  onChange={(event) =>
                    updateGame((game) => {
                      const target = game.mystery?.abilities.find((item) => item.id === ability.id);
                      if (target) target.effect = event.target.value as MysteryAbilityEffect;
                    })
                  }
                >
                  <option value="reveal">Reveal true card</option>
                  <option value="eliminate">Eliminate false card</option>
                  <option value="extra-turn">Extra accusation</option>
                </Select>
                <button
                  className="tiny-btn danger"
                  title="Delete ability"
                  onClick={() =>
                    updateGame((game) => {
                      if (game.mystery) {
                        game.mystery.abilities = game.mystery.abilities.filter((item) => item.id !== ability.id);
                      }
                    })
                  }
                >
                  ✕
                </button>
              </div>
              <TextInput
                value={ability.description}
                placeholder="What this ability reveals or changes"
                aria-label="Mystery ability description"
                onChange={(event) =>
                  updateGame((game) => {
                    const target = game.mystery?.abilities.find((item) => item.id === ability.id);
                    if (target) target.description = event.target.value;
                  }, `mystery-ability-description-${ability.id}`)
                }
              />
            </div>
          ))}
        </>
      )}

      {(cardGame.mode === 'adventure') ? (
        <>
          <div className="adventure-field-grid">
            <label className="labeled-field"><span>Hand</span><TextInput type="number" min={1} max={20} value={cardGame.handSize} aria-label="Hand size" onChange={(event) => updateGame((game) => void (game.handSize = Math.max(1, Math.min(20, Number(event.target.value) || 1))))} /></label>
            <label className="labeled-field"><span>Health</span><TextInput type="number" min={1} max={999} value={cardGame.startingHealth ?? 20} aria-label="Starting health" onChange={(event) => updateGame((game) => void (game.startingHealth = Math.max(1, Number(event.target.value) || 1)))} /></label>
            <label className="labeled-field"><span>Energy</span><TextInput type="number" min={1} max={20} value={cardGame.startingEnergy ?? 3} aria-label="Starting energy" onChange={(event) => updateGame((game) => void (game.startingEnergy = Math.max(1, Number(event.target.value) || 1)))} /></label>
            <label className="labeled-field"><span>Shadow limit</span><TextInput type="number" min={1} max={99} value={cardGame.shadowLimit ?? 10} aria-label="Shadow limit" onChange={(event) => updateGame((game) => void (game.shadowLimit = Math.max(1, Number(event.target.value) || 1)))} /></label>
            <label className="labeled-field"><span>Reversed %</span><TextInput type="number" min={0} max={100} value={cardGame.reverseChance ?? 0} aria-label="Reversed card chance" onChange={(event) => updateGame((game) => void (game.reverseChance = Math.max(0, Math.min(100, Number(event.target.value) || 0))))} /></label>
          </div>
          <p className="muted small">Hand size, starting health, energy per turn, Shadow limit, and reversed-card chance (%). Clicking a card plays it immediately.</p>
        </>
      ) : cardGame.mode === 'sets' ? (
        <>
          <div className="field-row">
            <TextInput
              type="number"
              min={1}
              max={20}
              value={cardGame.handSize}
              aria-label="Hand size"
              onChange={(event) => updateGame((game) => void (game.handSize = Math.max(1, Math.min(20, Number(event.target.value) || 1))))}
            />
            <TextInput
              type="number"
              min={1}
              max={9999}
              value={cardGame.targetScore}
              aria-label="Target score"
              onChange={(event) => updateGame((game) => void (game.targetScore = Math.max(1, Number(event.target.value) || 1)))}
            />
            <TextInput
              type="number"
              min={0}
              max={999}
              value={cardGame.maxTurns}
              aria-label="Maximum turns"
              onChange={(event) => updateGame((game) => void (game.maxTurns = Math.max(0, Number(event.target.value) || 0)))}
            />
          </div>
          <p className="muted small">Hand size, target score, and maximum turns (0 = unlimited). Select cards, then Play Selected to match a scoring set.</p>
        </>
      ) : null}

      {cardGame.mode !== 'mystery' && (
        <>
      <div className="deck-builder">
        <div className="deck-builder-head">
          <strong>Deck composition</strong>
          <span className="muted small">
            {cardGame.deck.length} deck · {cardGame.startingHand.length} opening
          </span>
        </div>
        <p className="muted small">Set how many copies of each card belong in the deck and the optional opening hand. Counts are stored as deck entries; use Shuffle to randomize play order.</p>
        {cardGame.cards.length === 0 && <p className="muted small">Add a card first, then set its counts here.</p>}
        {cardGame.cards.length > 0 && (
          <div className="deck-builder-grid">
            <span />
            <span>Deck</span>
            <span>Opening</span>
            {cardGame.cards.map((card) => {
              const deckCount = countLabels(cardGame.deck)[card.label] ?? 0;
              const handCount = countLabels(cardGame.startingHand)[card.label] ?? 0;
              return (
                <React.Fragment key={card.id}>
                  <div className="deck-card-identity">
                    <span className="deck-swatch" style={{ background: card.color || '#f0b429' }} />
                    <span className="deck-card-copy">
                      <strong>{card.label || 'Untitled card'}</strong>
                      <small>{card.suit || 'No suit'}{card.value ? ` \u00b7 ${card.value}` : ''}</small>
                    </span>
                  </div>
                  <TextInput
                    type="number"
                    min={0}
                    max={99}
                    value={deckCount}
                    aria-label={`Deck copies of ${card.label}`}
                    onChange={(event) =>
                      updateGame((game) => {
                        game.deck = setLabelCount(game.deck, card.label, Number(event.target.value));
                      }, `deck-count-${card.id}`)
                    }
                  />
                  <TextInput
                    type="number"
                    min={0}
                    max={99}
                    value={handCount}
                    aria-label={`Opening hand copies of ${card.label}`}
                    onChange={(event) =>
                      updateGame((game) => {
                        game.startingHand = setLabelCount(game.startingHand, card.label, Number(event.target.value));
                      }, `hand-count-${card.id}`)
                    }
                  />
                </React.Fragment>
              );
            })}
          </div>
        )}
      </div>
      <Toggle
        checked={cardGame.shuffle}
        onChange={(value) => updateGame((game) => void (game.shuffle = value))}
        label="Shuffle the deck"
      />

      {!cardGame.shuffle && (
        <div className="deck-order">
          <div className="deck-builder-head">
            <strong>Deck order</strong>
            <Badge>{cardGame.deck.length}</Badge>
          </div>
          <p className="muted small">Drag rows to reorder, or use the arrow buttons. Cards are drawn from top to bottom; opening-hand copies are removed from this order first.</p>
          {cardGame.deck.length === 0 && <p className="muted small">The deck is empty. Add counts above to place cards here.</p>}
          {cardGame.deck.map((label, index) => {
            const meta = cardGame.cards.find((card) => card.label === label);
            const rowClass = [
              'deck-order-row',
              draggingIndex === index ? 'is-dragging' : '',
              dropIndex === index && draggingIndex !== index ? 'is-drop-target' : '',
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <div
                className={rowClass}
                key={`${label}-${index}`}
                draggable
                title="Drag to reorder this deck entry"
                onDragStart={(event) => {
                  setDraggingIndex(index);
                  event.dataTransfer.effectAllowed = 'move';
                  event.dataTransfer.setData('text/plain', String(index));
                }}
                onDragEnd={() => {
                  setDraggingIndex(null);
                  setDropIndex(null);
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                  event.dataTransfer.dropEffect = 'move';
                  if (dropIndex !== index) setDropIndex(index);
                }}
                onDragLeave={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropIndex(null);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  const rawIndex = Number(event.dataTransfer.getData('text/plain'));
                  reorderDeck(Number.isInteger(rawIndex) ? rawIndex : draggingIndex ?? index, index);
                  setDraggingIndex(null);
                  setDropIndex(null);
                }}
              >
                <span className="deck-order-grip" aria-hidden="true" />
                <span className="deck-order-index">{index + 1}</span>
                <span className="deck-swatch" style={{ background: meta?.color || '#f0b429' }} />
                <span className="deck-order-label">{label}</span>
                <button
                  className="tiny-btn"
                  title="Move card up"
                  disabled={index === 0}
                  onClick={() =>
                    updateGame((game) => {
                      const next = game.deck.slice();
                      const previous = next[index - 1];
                      next[index - 1] = next[index];
                      next[index] = previous;
                      game.deck = next;
                    })
                  }
                >
                  ↑
                </button>
                <button
                  className="tiny-btn"
                  title="Move card down"
                  disabled={index === cardGame.deck.length - 1}
                  onClick={() =>
                    updateGame((game) => {
                      const next = game.deck.slice();
                      const following = next[index + 1];
                      next[index + 1] = next[index];
                      next[index] = following;
                      game.deck = next;
                    })
                  }
                >
                  ↓
                </button>
                <button
                  className="tiny-btn danger"
                  title="Remove this deck entry"
                  onClick={() =>
                    updateGame((game) => {
                      game.deck = game.deck.filter((_, deckIndex) => deckIndex !== index);
                    })
                  }
                >
                  ✕
                </button>
              </div>
            );
          })}
        </div>
      )}

      <div className="editor-subhead">
        <strong>Cards</strong>
        <Button
          size="sm"
          variant="ghost"
          onClick={() =>
            updateGame((game) => {
              const card = newCard(game.cards.length);
              game.cards.push(card);
              game.deck.push(card.label);
            })
          }
        >
          + Add card
        </Button>
      </div>
      {cardGame.cards.length === 0 && <p className="muted small">Add cards before defining a deck or scoring sets.</p>}
      {cardGame.cards.map((card) => (
        <div className="card-def-row" key={card.id}>
          <TextInput
            value={card.label}
            placeholder="Label"
            aria-label="Card label"
            onChange={(event) =>
              updateGame((game) => {
                const target = game.cards.find((item) => item.id === card.id);
                if (!target) return;
                const previous = target.label;
                target.label = event.target.value;
                game.deck = game.deck.map((label) => (label === previous ? event.target.value : label));
                game.startingHand = game.startingHand.map((label) => (label === previous ? event.target.value : label));
                game.rules.forEach((rule) => {
                  rule.cards = rule.cards.map((label) => (label === previous ? event.target.value : label));
                });
              }, `card-label-${card.id}`)
            }
          />
          <TextInput
            value={card.suit}
            placeholder="Suit"
            aria-label="Card suit"
            onChange={(event) =>
              updateGame((game) => {
                const target = game.cards.find((item) => item.id === card.id);
                if (target) target.suit = event.target.value;
              }, `card-suit-${card.id}`)
            }
          />
          <TextInput
            type="number"
            value={card.value}
            aria-label="Card value"
            onChange={(event) =>
              updateGame((game) => {
                const target = game.cards.find((item) => item.id === card.id);
                if (target) target.value = Number(event.target.value) || 0;
              })
            }
          />
          <TextInput
            value={card.color ?? ''}
            placeholder="#d8b25c"
            aria-label="Card color"
            onChange={(event) =>
              updateGame((game) => {
                const target = game.cards.find((item) => item.id === card.id);
                if (target) target.color = event.target.value;
              }, `card-color-${card.id}`)
            }
          />
          <div className="card-def-stats">
            <Select
              value={card.ability ?? 'strike'}
              aria-label="Card ability"
              onChange={(event) =>
                updateGame((game) => {
                  const target = game.cards.find((item) => item.id === card.id);
                  if (target) target.ability = event.target.value as CardAbility;
                })
              }
            >
              <option value="strike">Strike</option>
              <option value="mend">Mend</option>
              <option value="ward">Ward</option>
              <option value="insight">Insight</option>
              <option value="wild">Wild</option>
            </Select>
            <TextInput
              type="number"
              min={1}
              max={99}
              value={card.power ?? card.value ?? 1}
              aria-label="Card power"
              onChange={(event) =>
                updateGame((game) => {
                  const target = game.cards.find((item) => item.id === card.id);
                  if (target) target.power = Math.max(1, Number(event.target.value) || 1);
                })
              }
            />
            <TextInput
              type="number"
              min={0}
              max={9}
              value={card.cost ?? 1}
              aria-label="Card energy cost"
              onChange={(event) =>
                updateGame((game) => {
                  const target = game.cards.find((item) => item.id === card.id);
                  if (target) target.cost = Math.max(0, Math.min(9, Number(event.target.value) || 0));
                })
              }
            />
            <TextInput
              type="number"
              min={1}
              max={99}
              value={card.reversedPower ?? Math.max(1, (card.power ?? card.value ?? 1) - 2)}
              aria-label="Reversed card power"
              onChange={(event) =>
                updateGame((game) => {
                  const target = game.cards.find((item) => item.id === card.id);
                  if (target) target.reversedPower = Math.max(1, Number(event.target.value) || 1);
                })
              }
            />
            <TextInput
              value={card.text ?? ''}
              placeholder="Card lore or effect note"
              aria-label="Card text"
              onChange={(event) =>
                updateGame((game) => {
                  const target = game.cards.find((item) => item.id === card.id);
                  if (target) target.text = event.target.value;
                }, `card-text-${card.id}`)
              }
            />
          </div>
          <button
            className="tiny-btn danger"
            title="Delete card"
            onClick={() =>
              updateGame((game) => {
                game.cards = game.cards.filter((item) => item.id !== card.id);
                game.deck = game.deck.filter((label) => label !== card.label);
                game.startingHand = game.startingHand.filter((label) => label !== card.label);
                game.rules.forEach((rule) => {
                  rule.cards = rule.cards.filter((label) => label !== card.label);
                });
              })
            }
          >
            ✕
          </button>
        </div>
      ))}
        </>
      )}

      {cardGame.mode === 'adventure' && (
        <>
          <div className="editor-subhead">
            <strong>Encounters</strong>
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                updateGame((game) => {
                  game.encounters = game.encounters ?? [];
                  game.encounters.push(newEncounter(game.encounters.length));
                })
              }
            >
              + Add encounter
            </Button>
          </div>
          {(cardGame.encounters ?? []).length === 0 && (
            <p className="muted small">Add encounters in play order. The final encounter wins the game.</p>
          )}
          {(cardGame.encounters ?? []).map((encounter, index) => (
            <div className="card-rule-card" key={encounter.id}>
              <div className="widget-head">
                <TextInput
                  value={encounter.name}
                  placeholder={`Encounter ${index + 1} name`}
                  aria-label="Encounter name"
                  onChange={(event) =>
                    updateGame((game) => {
                      const target = game.encounters?.find((item) => item.id === encounter.id);
                      if (target) target.name = event.target.value;
                    }, `encounter-name-${encounter.id}`)
                  }
                />
                <TextInput
                  value={encounter.realm}
                  placeholder="Realm"
                  aria-label="Encounter realm"
                  onChange={(event) =>
                    updateGame((game) => {
                      const target = game.encounters?.find((item) => item.id === encounter.id);
                      if (target) target.realm = event.target.value;
                    }, `encounter-realm-${encounter.id}`)
                  }
                />
                <button
                  className="tiny-btn danger"
                  title="Delete encounter"
                  onClick={() =>
                    updateGame((game) => void (game.encounters = (game.encounters ?? []).filter((item) => item.id !== encounter.id)))
                  }
                >
                  ✕
                </button>
              </div>
              <TextInput
                value={encounter.description}
                placeholder="What the Seekers face"
                aria-label="Encounter description"
                onChange={(event) =>
                  updateGame((game) => {
                    const target = game.encounters?.find((item) => item.id === encounter.id);
                    if (target) target.description = event.target.value;
                  }, `encounter-description-${encounter.id}`)
                }
              />
              <div className="adventure-field-grid encounter-field-grid">
                <label className="labeled-field"><span>Preferred suit</span><TextInput value={encounter.suit} placeholder="Wands" aria-label="Encounter suit" onChange={(event) => updateGame((game) => { const target = game.encounters?.find((item) => item.id === encounter.id); if (target) target.suit = event.target.value; }, `encounter-suit-${encounter.id}`)} /></label>
                <label className="labeled-field"><span>Resolve</span><TextInput type="number" min={1} max={999} value={encounter.difficulty} aria-label="Encounter difficulty" onChange={(event) => updateGame((game) => { const target = game.encounters?.find((item) => item.id === encounter.id); if (target) target.difficulty = Math.max(1, Number(event.target.value) || 1); })} /></label>
                <label className="labeled-field"><span>Strike</span><TextInput type="number" min={0} max={99} value={encounter.damage} aria-label="Encounter damage" onChange={(event) => updateGame((game) => { const target = game.encounters?.find((item) => item.id === encounter.id); if (target) target.damage = Math.max(0, Number(event.target.value) || 0); })} /></label>
                <label className="labeled-field"><span>Shadow</span><TextInput type="number" min={0} max={99} value={encounter.shadow} aria-label="Encounter shadow" onChange={(event) => updateGame((game) => { const target = game.encounters?.find((item) => item.id === encounter.id); if (target) target.shadow = Math.max(0, Number(event.target.value) || 0); })} /></label>
              </div>
              <TextInput
                value={encounter.reward}
                placeholder="Reward or consequence text"
                aria-label="Encounter reward"
                onChange={(event) =>
                  updateGame((game) => {
                    const target = game.encounters?.find((item) => item.id === encounter.id);
                    if (target) target.reward = event.target.value;
                  }, `encounter-reward-${encounter.id}`)
                }
              />
            </div>
          ))}
        </>
      )}

      {cardGame.mode === 'sets' && (
        <>
      <div className="editor-subhead">
        <strong>Scoring sets</strong>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => updateGame((game) => void game.rules.push(newCardRule(game.rules.length)))}
        >
          + Add set
        </Button>
      </div>
      {cardGame.rules.length === 0 && <p className="muted small">Add at least one valid set so players can score.</p>}
      {cardGame.rules.map((rule) => (
        <div className="card-rule-card" key={rule.id}>
          <div className="widget-head">
            <TextInput
              value={rule.name}
              placeholder="Set name"
              aria-label="Card set name"
              onChange={(event) =>
                updateGame((game) => {
                  const target = game.rules.find((item) => item.id === rule.id);
                  if (target) target.name = event.target.value;
                }, `card-rule-name-${rule.id}`)
              }
            />
            <TextInput
              type="number"
              min={0}
              value={rule.points}
              aria-label="Card set points"
              onChange={(event) =>
                updateGame((game) => {
                  const target = game.rules.find((item) => item.id === rule.id);
                  if (target) target.points = Math.max(0, Number(event.target.value) || 0);
                })
              }
            />
            <button
              className="tiny-btn danger"
              title="Delete set"
              onClick={() => updateGame((game) => void (game.rules = game.rules.filter((item) => item.id !== rule.id)))}
            >
              ✕
            </button>
          </div>
          <TextInput
            value={csv(rule.cards)}
            placeholder="Cards in this set: Sun, Moon, Star"
            aria-label="Card set cards"
            onChange={(event) =>
              updateGame((game) => {
                const target = game.rules.find((item) => item.id === rule.id);
                if (target) target.cards = fromCsv(event.target.value);
              }, `card-rule-cards-${rule.id}`)
            }
          />
          <TextInput
            value={rule.description}
            placeholder="Optional rule description"
            aria-label="Card set description"
            onChange={(event) =>
              updateGame((game) => {
                const target = game.rules.find((item) => item.id === rule.id);
                if (target) target.description = event.target.value;
              }, `card-rule-description-${rule.id}`)
            }
          />
        </div>
      ))}
        </>
      )}
    </div>
  );
}

function checkForWidget(widget: ActivityWidget): ActivityCheck {
  if (widget.type === 'sequence') return { type: 'sequence', widgetId: widget.id, value: [] };
  if (widget.type === 'grid') return { type: 'grid', widgetId: widget.id, value: [] };
  return { type: 'equals', widgetId: widget.id, value: '' };
}

function checkText(check: ActivityCheck): string {
  if (check.type === 'sequence') return check.value.join(', ');
  if (check.type === 'grid') return check.value.join(', ');
  return check.value;
}

function updateCheckValue(check: ActivityCheck, value: string): ActivityCheck {
  if (check.type === 'sequence') return { ...check, value: fromCsv(value) };
  if (check.type === 'grid') {
    return {
      ...check,
      value: fromCsv(value)
        .map((item) => Number(item))
        .filter((item) => Number.isFinite(item)),
    };
  }
  return { ...check, value };
}

export function ActivitiesEditor() {
  const { project, update } = useProject();
  const activities = project.activities ?? [];

  const patch = (id: string, mutate: (activity: ActivityDefinition) => void, coalesce?: string) =>
    update(
      (p) => {
        const target = p.activities?.find((activity) => activity.id === id);
        if (target) mutate(target);
      },
      { coalesce },
    );

  const addWidget = (id: string, type: ActivityWidgetType) => {
    patch(id, (activity) => {
      const widget = newWidget();
      widget.type = type;
      widget.label =
        type === 'sequence'
          ? 'Order'
          : type === 'grid'
            ? 'Grid'
            : type === 'choice'
              ? 'Choose one'
              : type === 'number'
                ? 'Number'
                : 'Answer';
      if (type === 'choice' || type === 'sequence') widget.options = ['Option 1', 'Option 2'];
      if (type === 'grid') {
        widget.rows = 3;
        widget.cols = 3;
        widget.cells = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
      }
      activity.widgets.push(widget);
      activity.checks.push(checkForWidget(widget));
    });
  };

  return (
    <Section
      title="Activities"
      hint="Reusable interactive screens for puzzles, quizzes, shops, crafting, card games and board games. Actions can open an activity and branch on success, failure or cancel."
      actions={<Badge>{activities.length}</Badge>}
    >
      {activities.length === 0 && (
        <p className="muted small">
          No activities yet. Create one, add widgets and checks, then use “Open activity” in an action list.
        </p>
      )}
      {activities.map((activity) => (
        <div className="activity-card" key={activity.id}>
          <div className="activity-head">
            <TextInput
              value={activity.name}
              placeholder="Activity name"
              aria-label="Activity name"
              onChange={(event) =>
                patch(activity.id, (target) => void (target.name = event.target.value), `activity-name-${activity.id}`)
              }
            />
            <button
              className="tiny-btn danger"
              title="Delete activity"
              onClick={() =>
                update((p) => {
                  p.activities = (p.activities ?? []).filter((item) => item.id !== activity.id);
                })
              }
            >
              ✕
            </button>
          </div>

          <div className="field-row">
            <Select
              value={activity.kind}
              aria-label={`Kind for ${activity.name}`}
              onChange={(event) =>
                patch(activity.id, (target) => {
                  target.kind = event.target.value as ActivityKind;
                  if (target.kind === 'cards' && !target.cardGame) target.cardGame = newCardGame();
                })
              }
            >
              {ACTIVITY_KINDS.map((kind) => (
                <option key={kind.value} value={kind.value}>
                  {kind.label}
                </option>
              ))}
            </Select>
            <Select
              value={activity.mode}
              aria-label={`Display mode for ${activity.name}`}
              onChange={(event) => patch(activity.id, (target) => void (target.mode = event.target.value as ActivityDefinition['mode']))}
            >
              <option value="modal">Windowed</option>
              <option value="fullscreen">Full screen</option>
            </Select>
            <Select
              value={activity.matchMode}
              aria-label={`Check mode for ${activity.name}`}
              onChange={(event) =>
                patch(activity.id, (target) => void (target.matchMode = event.target.value as ActivityDefinition['matchMode']))
              }
            >
              <option value="all">Every check passes</option>
              <option value="any">Any check passes</option>
            </Select>
          </div>

          <TextInput
            value={activity.title}
            placeholder="Heading shown to the player"
            aria-label="Activity title"
            onChange={(event) =>
              patch(activity.id, (target) => void (target.title = event.target.value), `activity-title-${activity.id}`)
            }
          />
          <TextArea
            rows={2}
            value={activity.instructions}
            placeholder="Instructions or puzzle prompt"
            aria-label="Activity instructions"
            onChange={(event) =>
              patch(activity.id, (target) => void (target.instructions = event.target.value), `activity-instructions-${activity.id}`)
            }
          />

          <div className="field-row">
            <TextInput
              type="number"
              min={0}
              max={999}
              value={activity.attempts}
              aria-label="Attempt limit"
              onChange={(event) =>
                patch(activity.id, (target) => void (target.attempts = Math.max(0, Number(event.target.value) || 0)))
              }
            />
            <Toggle
              checked={activity.allowRetry}
              onChange={(value) => patch(activity.id, (target) => void (target.allowRetry = value))}
              label="Allow retry"
            />
          </div>
          <p className="muted small">Attempts: 0 means unlimited. Leave activity closes the window.</p>

          <div className="field-row">
            <TextInput
              value={activity.successText}
              placeholder="Success message"
              aria-label="Success message"
              onChange={(event) =>
                patch(activity.id, (target) => void (target.successText = event.target.value), `activity-success-${activity.id}`)
              }
            />
            <TextInput
              value={activity.failureText}
              placeholder="Failure message"
              aria-label="Failure message"
              onChange={(event) =>
                patch(activity.id, (target) => void (target.failureText = event.target.value), `activity-failure-${activity.id}`)
              }
            />
          </div>

          {activity.kind === 'cards' && <CardGameEditor activity={activity} patch={patch} />}

          {activity.kind !== 'cards' && (
            <>
          <div className="editor-subsection">
            <div className="editor-subhead">
              <strong>Widgets</strong>
              <Badge>{activity.widgets.length}</Badge>
            </div>
            {activity.widgets.map((widget) => (
              <div className="widget-card" key={widget.id}>
                <div className="widget-head">
                  <TextInput
                    value={widget.label}
                    placeholder="Widget label"
                    aria-label="Widget label"
                    onChange={(event) =>
                      patch(activity.id, (target) => {
                        const item = target.widgets.find((entry) => entry.id === widget.id);
                        if (item) item.label = event.target.value;
                      }, `widget-label-${widget.id}`)
                    }
                  />
                  <Select
                    value={widget.type}
                    aria-label={`Type for ${widget.label}`}
                    onChange={(event) =>
                      patch(activity.id, (target) => {
                        const item = target.widgets.find((entry) => entry.id === widget.id);
                        if (!item) return;
                        const nextType = event.target.value as ActivityWidgetType;
                        item.type = nextType;
                        if (nextType === 'choice' || nextType === 'sequence') {
                          item.options = item.options?.length ? item.options : ['Option 1', 'Option 2'];
                        }
                        if (nextType === 'grid') {
                          item.rows = item.rows || 3;
                          item.cols = item.cols || 3;
                          item.cells = item.cells?.length
                            ? item.cells
                            : ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
                        }
                      })
                    }
                  >
                    {WIDGET_TYPES.map((type) => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </Select>
                  <button
                    className="tiny-btn danger"
                    title="Delete widget"
                    onClick={() =>
                      patch(activity.id, (target) => {
                        target.widgets = target.widgets.filter((item) => item.id !== widget.id);
                        target.checks = target.checks.filter((check) => check.widgetId !== widget.id);
                      })
                    }
                  >
                    ✕
                  </button>
                </div>

                {(widget.type === 'text' || widget.type === 'number') && (
                  <div className="field-row">
                    <TextInput
                      value={widget.placeholder ?? ''}
                      placeholder="Placeholder"
                      aria-label="Widget placeholder"
                      onChange={(event) =>
                        patch(activity.id, (target) => {
                          const item = target.widgets.find((entry) => entry.id === widget.id);
                          if (item) item.placeholder = event.target.value;
                        }, `widget-placeholder-${widget.id}`)
                      }
                    />
                    {widget.type === 'number' && (
                      <div className="pair">
                        <TextInput
                          type="number"
                          value={widget.min ?? ''}
                          placeholder="min"
                          aria-label="Minimum"
                          onChange={(event) =>
                            patch(activity.id, (target) => {
                              const item = target.widgets.find((entry) => entry.id === widget.id);
                              if (item) item.min = Number(event.target.value);
                            })
                          }
                        />
                        <TextInput
                          type="number"
                          value={widget.max ?? ''}
                          placeholder="max"
                          aria-label="Maximum"
                          onChange={(event) =>
                            patch(activity.id, (target) => {
                              const item = target.widgets.find((entry) => entry.id === widget.id);
                              if (item) item.max = Number(event.target.value);
                            })
                          }
                        />
                      </div>
                    )}
                  </div>
                )}

                {(widget.type === 'choice' || widget.type === 'sequence') && (
                  <TextInput
                    value={csv(widget.options)}
                    placeholder="Option 1, Option 2, Option 3"
                    aria-label="Widget options"
                    onChange={(event) =>
                      patch(activity.id, (target) => {
                        const item = target.widgets.find((entry) => entry.id === widget.id);
                        if (item) item.options = fromCsv(event.target.value);
                      }, `widget-options-${widget.id}`)
                    }
                  />
                )}

                {widget.type === 'grid' && (
                  <>
                    <div className="field-row">
                      <TextInput
                        type="number"
                        min={1}
                        max={20}
                        value={widget.rows ?? 1}
                        aria-label="Grid rows"
                        onChange={(event) =>
                          patch(activity.id, (target) => {
                            const item = target.widgets.find((entry) => entry.id === widget.id);
                            if (item) item.rows = Math.max(1, Number(event.target.value) || 1);
                          })
                        }
                      />
                      <TextInput
                        type="number"
                        min={1}
                        max={20}
                        value={widget.cols ?? 1}
                        aria-label="Grid columns"
                        onChange={(event) =>
                          patch(activity.id, (target) => {
                            const item = target.widgets.find((entry) => entry.id === widget.id);
                            if (item) item.cols = Math.max(1, Number(event.target.value) || 1);
                          })
                        }
                      />
                    </div>
                    <TextInput
                      value={csv(widget.cells)}
                      placeholder="Cell labels, left to right"
                      aria-label="Grid cells"
                      onChange={(event) =>
                        patch(activity.id, (target) => {
                          const item = target.widgets.find((entry) => entry.id === widget.id);
                          if (item) item.cells = fromCsv(event.target.value);
                        }, `widget-cells-${widget.id}`)
                      }
                    />
                  </>
                )}
              </div>
            ))}
            <Select
              value=""
              aria-label="Add widget"
              onChange={(event) => {
                const type = event.target.value as ActivityWidgetType;
                if (type) addWidget(activity.id, type);
              }}
            >
              <option value="">+ Add widget…</option>
              {WIDGET_TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="editor-subsection">
            <div className="editor-subhead">
              <strong>Checks</strong>
              <Badge>{activity.checks.length}</Badge>
            </div>
            {activity.checks.length === 0 && (
              <p className="muted small">No checks yet. An empty check list always succeeds.</p>
            )}
            {activity.checks.map((check, checkIndex) => (
              <div className="check-row" key={`${check.widgetId}-${checkIndex}`}>
                <Select
                  value={check.widgetId}
                  aria-label="Check widget"
                  onChange={(event) =>
                    patch(activity.id, (target) => {
                      const widget = target.widgets.find((item) => item.id === event.target.value);
                      if (widget) target.checks[checkIndex] = checkForWidget(widget);
                    })
                  }
                >
                  <option value="">Choose widget…</option>
                  {activity.widgets.map((widget) => (
                    <option key={widget.id} value={widget.id}>
                      {widget.label} ({widget.type})
                    </option>
                  ))}
                </Select>
                <TextInput
                  value={checkText(check)}
                  placeholder={
                    check.type === 'sequence'
                      ? 'Option 1, Option 2'
                      : check.type === 'grid'
                        ? 'Selected cell indexes, e.g. 0, 4, 8'
                        : 'Expected value'
                  }
                  aria-label="Expected value"
                  onChange={(event) =>
                    patch(activity.id, (target) => {
                      const current = target.checks[checkIndex];
                      if (current) target.checks[checkIndex] = updateCheckValue(current, event.target.value);
                    }, `check-value-${activity.id}-${checkIndex}`)
                  }
                />
                <button
                  className="tiny-btn danger"
                  title="Delete check"
                  onClick={() =>
                    patch(activity.id, (target) => {
                      target.checks.splice(checkIndex, 1);
                    })
                  }
                >
                  ✕
                </button>
              </div>
            ))}
            <Button
              size="sm"
              variant="ghost"
              disabled={!activity.widgets.length}
              onClick={() =>
                patch(activity.id, (target) => {
                  if (target.widgets[0]) target.checks.push(checkForWidget(target.widgets[0]));
                })
              }
            >
              + Add check
            </Button>
          </div>
            </>
          )}
        </div>
      ))}
      <Button
        size="sm"
        onClick={() =>
          update((p) => {
            p.activities = [...(p.activities ?? []), newActivity()];
          })
        }
      >
        + Add activity
      </Button>
    </Section>
  );
}

export function QuestsEditor() {
  const { project, update } = useProject();
  const quests = project.quests ?? [];

  const patch = (id: string, mutate: (quest: QuestDefinition) => void, coalesce?: string) =>
    update(
      (p) => {
        const target = p.quests?.find((quest) => quest.id === id);
        if (target) mutate(target);
      },
      { coalesce },
    );

  const patchStage = (questId: string, stageId: string, mutate: (stage: QuestStage) => void, coalesce?: string) =>
    patch(questId, (quest) => {
      const stage = quest.stages.find((item) => item.id === stageId);
      if (stage) mutate(stage);
    }, coalesce);

  return (
    <Section
      title="Quests"
      hint="Optional or required storylines with stages and objectives. Complete objectives from actions; entering or completing a stage can run its own action lists."
      actions={<Badge>{quests.length}</Badge>}
    >
      {quests.length === 0 && (
        <p className="muted small">No quests yet. Add one, give it stages and objectives, then use quest actions to start it.</p>
      )}
      {quests.map((quest) => (
        <div className="quest-card" key={quest.id}>
          <div className="quest-head">
            <TextInput
              value={quest.title}
              placeholder="Quest title"
              aria-label="Quest title"
              onChange={(event) =>
                patch(quest.id, (target) => void (target.title = event.target.value), `quest-title-${quest.id}`)
              }
            />
            <Select
              value={quest.initial}
              aria-label={`Initial state for ${quest.title}`}
              onChange={(event) =>
                patch(quest.id, (target) => void (target.initial = event.target.value as QuestDefinition['initial']))
              }
            >
              <option value="hidden">Hidden at start</option>
              <option value="active">Active at start</option>
              <option value="complete">Completed at start</option>
            </Select>
            <button
              className="tiny-btn danger"
              title="Delete quest"
              onClick={() =>
                update((p) => {
                  p.quests = (p.quests ?? []).filter((item) => item.id !== quest.id);
                })
              }
            >
              ✕
            </button>
          </div>
          <TextArea
            rows={2}
            value={quest.description}
            placeholder="Quest description"
            aria-label="Quest description"
            onChange={(event) =>
              patch(quest.id, (target) => void (target.description = event.target.value), `quest-description-${quest.id}`)
            }
          />
          <Toggle
            checked={quest.repeatable}
            onChange={(value) => patch(quest.id, (target) => void (target.repeatable = value))}
            label="Repeatable"
          />

          <div className="editor-subsection">
            <div className="editor-subhead">
              <strong>Stages</strong>
              <Badge>{quest.stages.length}</Badge>
            </div>
            {quest.stages.map((stage, stageIndex) => (
              <div className="stage-card" key={stage.id}>
                <div className="stage-head">
                  <TextInput
                    value={stage.title}
                    placeholder="Stage title"
                    aria-label="Stage title"
                    onChange={(event) =>
                      patchStage(quest.id, stage.id, (target) => void (target.title = event.target.value), `stage-title-${stage.id}`)
                    }
                  />
                  <button
                    className="tiny-btn"
                    title="Move stage up"
                    disabled={stageIndex === 0}
                    onClick={() =>
                      patch(quest.id, (target) => {
                        if (stageIndex < 1) return;
                        const previous = target.stages[stageIndex - 1];
                        target.stages[stageIndex - 1] = target.stages[stageIndex];
                        target.stages[stageIndex] = previous;
                      })
                    }
                  >
                    ↑
                  </button>
                  <button
                    className="tiny-btn"
                    title="Move stage down"
                    disabled={stageIndex === quest.stages.length - 1}
                    onClick={() =>
                      patch(quest.id, (target) => {
                        if (stageIndex >= target.stages.length - 1) return;
                        const next = target.stages[stageIndex + 1];
                        target.stages[stageIndex + 1] = target.stages[stageIndex];
                        target.stages[stageIndex] = next;
                      })
                    }
                  >
                    ↓
                  </button>
                  <button
                    className="tiny-btn danger"
                    title="Delete stage"
                    onClick={() =>
                      patch(quest.id, (target) => {
                        target.stages = target.stages.filter((item) => item.id !== stage.id);
                      })
                    }
                  >
                    ✕
                  </button>
                </div>
                <TextArea
                  rows={2}
                  value={stage.text}
                  placeholder="Stage description"
                  aria-label="Stage description"
                  onChange={(event) =>
                    patchStage(quest.id, stage.id, (target) => void (target.text = event.target.value), `stage-text-${stage.id}`)
                  }
                />
                <Select
                  value={stage.journalEntryId ?? ''}
                  aria-label={`Journal entry for ${stage.title}`}
                  onChange={(event) =>
                    patchStage(quest.id, stage.id, (target) => {
                      target.journalEntryId = event.target.value || null;
                    })
                  }
                >
                  <option value="">No journal entry</option>
                  {(project.journal ?? []).map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.title}
                    </option>
                  ))}
                </Select>

                <div className="editor-subhead">
                  <strong>Objectives</strong>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      patchStage(quest.id, stage.id, (target) => {
                        target.objectives.push(newObjective());
                      })
                    }
                  >
                    + Add
                  </Button>
                </div>
                {stage.objectives.map((objective) => (
                  <div className="objective-stack" key={objective.id}>
                    <div className="objective-row">
                    <TextInput
                      value={objective.text}
                      placeholder="Objective text"
                      aria-label="Objective text"
                      onChange={(event) =>
                        patchStage(quest.id, stage.id, (target) => {
                          const item = target.objectives.find((entry) => entry.id === objective.id);
                          if (item) item.text = event.target.value;
                        }, `objective-text-${objective.id}`)
                      }
                    />
                    <Toggle
                      checked={objective.optional}
                      onChange={(value) =>
                        patchStage(quest.id, stage.id, (target) => {
                          const item = target.objectives.find((entry) => entry.id === objective.id);
                          if (item) item.optional = value;
                        })
                      }
                      label="Optional"
                    />
                    <button
                      className="tiny-btn danger"
                      title="Delete objective"
                      onClick={() =>
                        patchStage(quest.id, stage.id, (target) => {
                          target.objectives = target.objectives.filter((entry) => entry.id !== objective.id);
                        })
                      }
                    >
                      ✕
                    </button>
                    </div>
                    <TextInput
                      value={objective.hint ?? ''}
                      placeholder="Hint shown when the player is blocked (optional)"
                      aria-label="Objective hint"
                      onChange={(event) =>
                        patchStage(quest.id, stage.id, (target) => {
                          const item = target.objectives.find((entry) => entry.id === objective.id);
                          if (item) item.hint = event.target.value;
                        }, `objective-hint-${objective.id}`)
                      }
                    />
                  </div>
                ))}

                <details className="advanced-block">
                  <summary>Stage actions</summary>
                  <div className="advanced-body">
                    <p className="muted small">On entering</p>
                    <ActionListEditor
                      actions={stage.onEnter}
                      onChange={(actions) => patchStage(quest.id, stage.id, (target) => void (target.onEnter = actions))}
                      project={project}
                    />
                    <p className="muted small">On completing</p>
                    <ActionListEditor
                      actions={stage.onComplete}
                      onChange={(actions) => patchStage(quest.id, stage.id, (target) => void (target.onComplete = actions))}
                      project={project}
                    />
                  </div>
                </details>
              </div>
            ))}
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                patch(quest.id, (target) => {
                  target.stages.push(newStage());
                })
              }
            >
              + Add stage
            </Button>
          </div>

          <div className="editor-subsection">
            <div className="editor-subhead">
              <strong>Rewards when completed</strong>
            </div>
            <ActionListEditor
              actions={quest.rewards}
              onChange={(actions) => patch(quest.id, (target) => void (target.rewards = actions))}
              project={project}
            />
          </div>
        </div>
      ))}
      <Button
        size="sm"
        onClick={() =>
          update((p) => {
            p.quests = [...(p.quests ?? []), newQuest()];
          })
        }
      >
        + Add quest
      </Button>
    </Section>
  );
}
