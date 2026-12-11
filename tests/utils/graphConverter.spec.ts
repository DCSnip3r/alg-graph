import { describe, it, expect } from 'vitest';
import { ancestorsOf, markBackwardLinks, type ForceGraphLink } from '../../src/utils/graphConverter';

describe('ancestorsOf', () => {
  // solved → a → b → c, solved → d, and a confluence link d → b. e is b's child.
  const links = [
    { source: 'solved', target: 'a' },
    { source: 'a', target: 'b' },
    { source: 'b', target: 'c' },
    { source: 'solved', target: 'd' },
    { source: 'd', target: 'b' },
    { source: 'b', target: 'e' },
  ];

  it('includes every path into the node, confluence links included', () => {
    expect([...ancestorsOf('b', links)].sort()).toEqual(['a', 'b', 'd', 'solved']);
  });

  it('excludes descendants and siblings', () => {
    const set = ancestorsOf('c', links);
    expect(set.has('e')).toBe(false);
    expect(set.has('c')).toBe(true);
  });

  it('accepts resolved node objects as link ends', () => {
    const resolved = links.map((l) => ({ source: { id: l.source }, target: { id: l.target } }));
    expect([...ancestorsOf('a', resolved)].sort()).toEqual(['a', 'solved']);
  });

  it('terminates on cycles', () => {
    const cyclic = [...links, { source: 'c', target: 'a' }];
    expect(ancestorsOf('a', cyclic).has('c')).toBe(true);
  });
});

describe('markBackwardLinks', () => {
  const backwardOf = (links: ForceGraphLink[]) => {
    markBackwardLinks(links);
    return links.filter((l) => l.backward).map((l) => `${l.source}>${l.target}`);
  };

  it('marks a link from a child back to its parent', () => {
    const links: ForceGraphLink[] = [
      { source: 'solved', target: 'a' },
      { source: 'a', target: 'b' },
      { source: 'b', target: 'a', confluence: true },
    ];
    expect(backwardOf(links)).toEqual(['b>a']);
  });

  it('leaves links to further ancestors and other branches alone', () => {
    // Like Sune Chain's last link, back to Solved from deep in the chain.
    const links: ForceGraphLink[] = [
      { source: 'solved', target: 'a' },
      { source: 'a', target: 'b' },
      { source: 'b', target: 'solved', confluence: true },
      { source: 'solved', target: 'd' },
      { source: 'd', target: 'b', confluence: true },
    ];
    expect(backwardOf(links)).toEqual([]);
  });
});
