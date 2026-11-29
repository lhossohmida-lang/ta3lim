import type { CapacitorConfig } from '@capacitor/cli';

/** Android phone + Android TV share this APK (docs/project/PLATFORM_STRATEGY.md §2-3). */
const config: CapacitorConfig = {
	appId: 'app.t3lime',
	appName: 'تعلّم',
	webDir: 'build',
	android: {
		allowMixedContent: false,
		captureInput: true,
		webContentsDebuggingEnabled: false
	},
	server: {
		androidScheme: 'https'
	},
	plugins: {
		PushNotifications: {
			presentationOptions: ['badge', 'sound', 'alert']
		}
	}
};

export default config;
