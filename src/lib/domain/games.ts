import type { GameType } from '../services/types';

export const GAME_TYPES: GameType[] = ['mental_math', 'logic', 'memory', 'pattern', 'culture'];

export const AVATARS: Record<string, string> = {
	owl: '🦉',
	fox: '🦊',
	cat: '🐱',
	lion: '🦁',
	panda: '🐼',
	rabbit: '🐰',
	turtle: '🐢',
	eagle: '🦅',
	camel: '🐪',
	dolphin: '🐬',
	bee: '🐝',
	ghost: '👻'
};

export const GAME_EMOJI: Record<GameType, string> = {
	mental_math: '🧮',
	logic: '🧩',
	memory: '🧠',
	pattern: '🔢',
	culture: '🌍'
};

/** Client-side nickname validation mirroring public.set_game_profile(). */
export function validNickname(n: string): boolean {
	const v = n.trim();
	return /^[A-Za-z0-9_ء-ي]{3,20}$/.test(v) && !/[0-9]{5,}/.test(v);
}

export type MatchOutcome = 'win' | 'lose' | 'draw';
export function outcome(myScore: number, otherScore: number): MatchOutcome {
	return myScore > otherScore ? 'win' : myScore < otherScore ? 'lose' : 'draw';
}
