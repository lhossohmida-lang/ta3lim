<script lang="ts">
	import {
		Sigma,
		Atom,
		Leaf,
		BookOpen,
		Languages,
		Globe,
		Brain,
		Map,
		Calculator,
		FlaskConical,
		Landmark,
		Music,
		Palette,
		Code,
		Dumbbell,
		BookMarked
	} from '@lucide/svelte';
	let { name, size = 22 }: { name: string; size?: number } = $props();
	const icons = {
		sigma: Sigma,
		atom: Atom,
		leaf: Leaf,
		'book-open': BookOpen,
		languages: Languages,
		globe: Globe,
		brain: Brain,
		map: Map,
		calculator: Calculator,
		flask: FlaskConical,
		landmark: Landmark,
		music: Music,
		palette: Palette,
		code: Code,
		sport: Dumbbell,
		book: BookMarked
	} as const;
	const Icon = $derived(icons[name as keyof typeof icons] ?? BookOpen);
</script>

<Icon {size} />
