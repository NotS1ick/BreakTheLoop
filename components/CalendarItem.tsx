import React from "react";

import { Box } from "@/components/ui/box";
import { Text } from "@/components/ui/text";
import { Heading } from "@/components/ui/heading";

interface CalendarItemProps {
  title: string;
  description: string;
  start: string;
  end: string;
  color: string;
}

export default function CalendarItem({
  title,
  description,
  start,
  end,
  color,
}: CalendarItemProps) {
  return (
    <Box className='flex flex-col gap-[5px] min-h-[60px]'>
      <Box className='flex flex-row items-center gap-[10px]'>
        <Box
          className='rounded-[360] aspect-square w-[18px]'
          style={{ backgroundColor: color }}
        />
        <Box className='flex flex-col'>
          <Text className='text-lg text-white font-[Ndot]'>{title}</Text>
          <Text className='text-[14px] text-white opacity-70 font-[Ndot]'>
            {end != null && end != "" ? start + " - " + end : start}
          </Text>
        </Box>
      </Box>
      <Box className='flex flex-col gap-[5px]' style={{ paddingLeft: 28 }}>
        <Text className='text-white font-[Ndot] text-xs'>{description}</Text>
      </Box>
    </Box>
  );
}
