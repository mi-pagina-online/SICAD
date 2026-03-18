<?php
include "conexion.php";

$documento = $_POST['documento'];

$validar = $conexion->query("
SELECT * FROM asistencias 
WHERE documento='$documento' AND salida IS NULL
ORDER BY id DESC LIMIT 1
");

if($validar->num_rows > 0){
    $conexion->query("
    UPDATE asistencias 
    SET salida = NOW() 
    WHERE documento='$documento' AND salida IS NULL
    ");

    echo "<script>
        alert('Salida registrada exitosamente');
        window.location='mock_actividad.html';
    </script>";
}else{
    echo "<script>
        alert('No existe un ingreso pendiente para este aprendiz');
        window.location='mock_actividad.html';
    </script>";
}
?>
