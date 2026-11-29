import { ClassroomView } from "@/components/classrooms/classroom-view";

export default async function LecturerClassroomPage({ params }: { params: Promise<{ classroomId: string }> }) {
  const { classroomId: id } = await params;
  return <ClassroomView id={id} />;
}
