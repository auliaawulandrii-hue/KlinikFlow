from backend.models.patient import Patient


class PatientRepository:

    def __init__(self):
        self.patients = {}
        self.next_id = 1

    def create(self, data):
        patient = Patient(
            id=self.next_id,
            **data
        )

        self.patients[patient.id] = patient
        self.next_id += 1

        return patient

    def get_all(self):
        return list(self.patients.values())

    def get_by_id(self, patient_id):
        return self.patients.get(patient_id)

    def update(self, patient_id, data):
        patient = Patient(
            id=patient_id,
            **data
        )

        self.patients[patient_id] = patient

        return patient

    def delete(self, patient_id):
        self.patients.pop(patient_id, None)