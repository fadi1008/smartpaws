class SmartPawsException(Exception):
    def __init__(self, message: str, code: str = "ERROR", status_code: int = 400):
        self.message = message
        self.code = code
        self.status_code = status_code

class UserNotFoundError(SmartPawsException):
    def __init__(self, user_id: str):
        super().__init__(f"User {user_id} not found", "USER_NOT_FOUND", 404)

class EmailAlreadyExistsError(SmartPawsException):
    def __init__(self, email: str):
        super().__init__(f"Email {email} already registered", "EMAIL_EXISTS", 409)

class AuthenticationError(SmartPawsException):
    def __init__(self):
        super().__init__("Invalid credentials", "AUTH_ERROR", 401)

class PermissionDeniedError(SmartPawsException):
    def __init__(self):
        super().__init__("Permission denied", "PERMISSION_DENIED", 403)

class AnimalNotFoundError(SmartPawsException):
    def __init__(self, animal_id: str):
        super().__init__(f"Animal {animal_id} not found", "ANIMAL_NOT_FOUND", 404)

class SignalementNotFoundError(SmartPawsException):
    def __init__(self, id: str):
        super().__init__(f"Report {id} not found", "SIGNALEMENT_NOT_FOUND", 404)