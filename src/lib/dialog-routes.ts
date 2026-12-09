/**
 * The routes that open over the page (a sheet on a phone): on a website, centred dialogs with a scrim
 * (src/app/_layout.tsx makes them transparent there, so the page stays under them; WebFrame draws them).
 */
export const DIALOG_ROUTES = ['log/new', 'add-site', 'auth', 'inspect', 'verify', 'dive/edit', 'dive/sign', 'dive/count'] as const;

export const isDialogRoute = (name: string) => (DIALOG_ROUTES as readonly string[]).includes(name);
