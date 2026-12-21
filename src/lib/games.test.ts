import { describe, expect, it } from 'vitest'
import { gameBucket, gameLabel, toggleGame } from './games'

describe('toggleGame', () => {
  it('adds and removes specific games', () => {
    expect(toggleGame(['NLH'], 'PLO', 'cash')).toEqual(['NLH', 'PLO'])
    expect(toggleGame(['NLH', 'PLO'], 'NLH', 'cash')).toEqual(['PLO'])
  })
  it('keeps at least one game', () => {
    expect(toggleGame(['NLH'], 'NLH', 'cash')).toEqual(['NLH'])
    expect(toggleGame(['Mixed'], 'Mixed', 'cash')).toEqual(['Mixed'])
  })
  it('makes Mixed exclusive with specific games', () => {
    expect(toggleGame(['NLH', 'PLO'], 'Mixed', 'cash')).toEqual(['Mixed'])
    expect(toggleGame(['Mixed'], 'PLO', 'cash')).toEqual(['PLO'])
  })
  it('is single-choice for table games', () => {
    expect(toggleGame(['Blackjack'], 'Craps', 'table_game')).toEqual(['Craps'])
  })
})

describe('labels and buckets', () => {
  it('labels several games as mixed', () => {
    expect(gameLabel(['NLH'])).toBe('NLH')
    expect(gameLabel(['NLH', 'Big O'])).toBe('Mixed (NLH + Big O)')
    expect(gameLabel(['Mixed'])).toBe('Mixed')
  })
  it('buckets several games and Mixed together', () => {
    expect(gameBucket(['PLO'])).toBe('PLO')
    expect(gameBucket(['NLH', 'PLO'])).toBe('Mixed')
    expect(gameBucket(['Mixed'])).toBe('Mixed')
  })
})
