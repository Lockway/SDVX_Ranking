// Tier maths. Volforce values and tier bounds are integer thousandths, like the build output.

// Index of the tier whose range holds `vf`, or -1.
export const tierIndex = (vf, tiers) => tiers.findIndex(t => vf >= t.min && vf < t.max);

// Where a Volforce stands: its tier, how far through it, and how far the next one is.
export function standing(vf, tiers) {
  const index = tierIndex(vf, tiers);
  const tier = tiers[index],
    next = tiers[index + 1] ?? null;
  return {
    tier,
    next,
    progress: next ? (vf - tier.min) / (tier.max - tier.min) : 1, // the top class has no upper bound in the game
    gap: next ? next.min - vf : 0,
  };
}
