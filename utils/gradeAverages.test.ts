import { calculateAverage, calculateWeightedAverage } from './gradeAverages';

it.each([
  ['9.50', 'examen', '9.70'],
  ['9.40', 'teza', '9.70'],
  ['9.51', 'examen', '9.70'],
  ['9,51', 'teza', '9.75'],
] as const)('truncates %s with %s grade 10 to %s', (grade, type, expected) => {
  const base = calculateAverage([grade])!;
  expect(calculateWeightedAverage(base, 10, type).toFixed(2)).toBe(expected);
});
