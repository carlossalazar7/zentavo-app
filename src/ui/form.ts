import { router } from 'expo-router';

export const closeForm = () => (router.canGoBack() ? router.back() : router.replace('/'));
