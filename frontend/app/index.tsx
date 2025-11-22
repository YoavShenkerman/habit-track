import React, { useEffect, useState } from "react";
import { View, Text, Button, StyleSheet, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";

export default function Index() {
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        checkLoginStatus();
    }, []);

    const checkLoginStatus = async () => {
        try {
            const token = await SecureStore.getItemAsync("access_token");

            if (token) {
                router.replace("/home");
            } else {
                setIsLoading(false);
            }
        } catch (e) {
            setIsLoading(false);
        }
    };

    if (isLoading) {
        return (
            <View style={styles.container}>
                <ActivityIndicator size="large" color="#0000ff" />
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <Text style={styles.title}>Welcome to Habit Tracker!</Text>
            <View style={styles.buttonContainer}>
                <Button title="Login" onPress={() => router.push("/login")} />
            </View>
            <View style={styles.buttonContainer}>
                <Button title="Register" onPress={() => router.push("/register")} />
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, justifyContent: "center", alignItems: "center", padding: 20 },
    title: { fontSize: 24, fontWeight: "bold", marginBottom: 40 },
    buttonContainer: { marginVertical: 10, width: '80%' } // קצת עיצוב לרווחים
});