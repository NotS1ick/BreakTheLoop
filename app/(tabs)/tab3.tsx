import React, { useState, useCallback, useMemo } from "react";
import {
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
} from "react-native";
import { Heading } from "@/components/ui/heading";
import { Text } from "@/components/ui/text";
import { HStack } from "@/components/ui/hstack";
import { VStack } from "@/components/ui/vstack";
import { Button, ButtonText } from "@/components/ui/button";
import {
  Modal,
  ModalBackdrop,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
} from "@/components/ui/modal";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import { Pressable } from "@/components/ui/pressable";
import RoutineItem from "@/components/RoutineItem";
import { useRoutineStore } from "@/store/useRoutineStore";
import { useAppBlockerStore } from "@/store/useAppBlockerStore";
import { useFocusEffect } from "expo-router";

export default function RoutinesTab() {
  const { routines, addRoutine, updateRoutine, deleteRoutine, toggleRoutine } =
    useRoutineStore();

  const { apps, loadApps, checkPermissions } = useAppBlockerStore();

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newRoutineName, setNewRoutineName] = useState("");

  const blockedApps = useMemo(() => {
    return apps.filter((app) => app.isBlocked);
  }, [apps]);

  useFocusEffect(
    useCallback(() => {
      checkPermissions();
      loadApps(true);
      return () => {};
    }, [checkPermissions, loadApps]),
  );

  const handleCreateRoutine = async () => {
    if (!newRoutineName.trim()) {
      Alert.alert("Error", "Please enter a routine name");
      return;
    }

    await addRoutine({
      name: newRoutineName.trim(),
      enabled: true,
      startTime: "09:00",
      endTime: "17:00",
      daysOfWeek: [1, 2, 3, 4, 5],
      blockedApps: [],
    });

    setNewRoutineName("");
    setShowCreateModal(false);
  };

  const handleDeleteRoutine = (id: string) => {
    Alert.alert(
      "Delete Routine",
      "Are you sure you want to delete this routine?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => deleteRoutine(id),
        },
      ],
    );
  };

  return (
    <View className='flex-1 bg-[#0a0a0a]'>
      <ScrollView
        className='flex-1'
        contentContainerStyle={{
          paddingTop: 64,
          paddingHorizontal: 24,
          paddingBottom: 120,
        }}
        showsVerticalScrollIndicator={false}>
        <HStack className='justify-between items-center mb-6'>
          <VStack>
            <Heading className='text-white text-2xl font-ndot'>
              Routines
            </Heading>
          </VStack>
          <TouchableOpacity
            onPress={() => setShowCreateModal(true)}
            className='w-11 h-11 rounded-full bg-white/5 items-center justify-center border border-white/10'>
            <FontAwesome name='plus' size={18} color='white' />
          </TouchableOpacity>
        </HStack>

        <View className='bg-[#F20F0C]/10 rounded-2xl p-4 border mb-6'>
          <HStack className='items-start gap-3'>
            <FontAwesome name='info-circle' size={18} color='#F20F0C' />
            <Text className='text-white/70 font-ndot text-xs flex-1'>
              Routines will block the apps you've selected in the Apps tab
              during the scheduled times.
            </Text>
          </HStack>
        </View>

        {routines.length === 0 && (
          <View className='bg-white/5 rounded-3xl p-8 border border-white/10 items-center'>
            <FontAwesome name='clock-o' size={48} color='#F20F0C' />
            <Text className='text-white font-ndot text-lg mt-4 text-center'>
              No Routines Yet
            </Text>
            <Text className='text-white/50 font-ndot text-sm mt-2 text-center'>
              Create a routine to automatically block apps during certain hours
            </Text>
            <TouchableOpacity
              onPress={() => setShowCreateModal(true)}
              className='bg-[#F20F0C] px-6 py-3 rounded-xl mt-6'>
              <Text className='text-white font-ndot'>Create Routine</Text>
            </TouchableOpacity>
          </View>
        )}

        <VStack className='gap-4'>
          {routines.map((routine) => (
            <RoutineItem
              key={routine.id}
              routine={routine}
              blockedApps={blockedApps}
              onToggle={toggleRoutine}
              onUpdate={updateRoutine}
              onDelete={handleDeleteRoutine}
            />
          ))}
        </VStack>
      </ScrollView>

      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        size='md'>
        <ModalBackdrop />
        <ModalContent className='bg-[#161616] border border-[#F20F0C] rounded-3xl'>
          <ModalHeader>
            <Heading className='text-white font-ndot text-xl'>
              New Routine
            </Heading>
          </ModalHeader>
          <ModalBody>
            <VStack className='gap-4'>
              <VStack className='gap-2'>
                <Text className='text-white/60 font-ndot text-sm'>
                  Routine Name
                </Text>
                <TextInput
                  value={newRoutineName}
                  onChangeText={setNewRoutineName}
                  placeholder='e.g., Work Hours, Study Time...'
                  placeholderTextColor='#666'
                  className='bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white font-ndot'
                />
              </VStack>
              <Text className='text-white/40 font-ndot text-xs'>
                Apps blocked in the Apps tab will be blocked during this
                routine's time.
              </Text>
            </VStack>
          </ModalBody>
          <ModalFooter className='gap-4'>
            <Button
              variant='solid'
              className='bg-white/10 flex-1'
              onPress={() => {
                setNewRoutineName("");
                setShowCreateModal(false);
              }}>
              <ButtonText className='text-white font-ndot'>Cancel</ButtonText>
            </Button>
            <Button
              variant='solid'
              className='bg-[#F20F0C]  flex-1'
              onPress={handleCreateRoutine}>
              <ButtonText className='text-white font-ndot'>Create</ButtonText>
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </View>
  );
}
